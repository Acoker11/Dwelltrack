from decimal import Decimal

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import User
from .models import Property, MaintenanceRequest
from .permissions import IsLandlord, IsLandlordOrReadOnly, MaintenanceRequestPermission
from .serializers import PropertySerializer, MaintenanceRequestSerializer
from .services import ExternalAPIError, geocode_county, get_fair_market_rent

# If any of these change, the county may have changed too.
ADDRESS_FIELDS = ["address", "city", "state", "zip_code"]


def lookup_county_code(address, city, state, zip_code):
    # A landlord should still be able to save a property when Census is down or has no match.
    # Return None in both cases; the fair-market-rent endpoint tries again later.
    try:
        return geocode_county(address, city, state, zip_code)
    except ExternalAPIError:
        return None


def money(amount):
    # Money as text with 2 decimals, like "1400.00", matching docs/api.md.
    return str(Decimal(amount).quantize(Decimal("0.01")))


class PropertyViewSet(viewsets.ModelViewSet):
    serializer_class = PropertySerializer
    # Role rule (403): only landlords write.
    permission_classes = [IsAuthenticated, IsLandlordOrReadOnly]

    def get_queryset(self):
        # Ownership rule (404): landlords see what they own, tenants see the property they're linked to.
        user = self.request.user
        if user.role == User.Role.LANDLORD:
            return Property.objects.filter(owner=user)
        return Property.objects.filter(id=user.property_id)

    def perform_create(self, serializer):
        # Ask Census for the county first, then save everything in one go.
        data = serializer.validated_data
        county_code = lookup_county_code(
            data["address"], data["city"], data["state"], data["zip_code"]
        )
        serializer.save(owner=self.request.user, county_code=county_code)

    def perform_update(self, serializer):
        # Only call Census if part of the address actually changed (e.g. not for a rent edit).
        data = serializer.validated_data
        old = serializer.instance
        changed = any(
            field in data and data[field] != getattr(old, field) for field in ADDRESS_FIELDS
        )
        if changed:
            # PATCH may send only some fields, so fill the rest from the saved property.
            full = {field: data.get(field, getattr(old, field)) for field in ADDRESS_FIELDS}
            serializer.save(county_code=lookup_county_code(**full))
        else:
            serializer.save()

    # GET /api/properties/{id}/fair-market-rent/ (landlords only; a tenant gets 403).
    @action(
        detail=True,
        methods=["get"],
        url_path="fair-market-rent",
        permission_classes=[IsAuthenticated, IsLandlord],
    )
    def fair_market_rent(self, request, pk=None):
        # get_object() only searches this landlord's properties, so someone else's is a 404.
        prop = self.get_object()
        result = {
            "monthly_rent": money(prop.monthly_rent),
            "fair_market_rent": None,
            "difference": None,
            "fmr_area": None,
            "num_bedrooms": prop.num_bedrooms,
            "county_code": prop.county_code,
            "message": None,
        }
        try:
            # Census was down when the property was saved? Try once more now.
            if not prop.county_code:
                county_code = geocode_county(
                    prop.address, prop.city, prop.state, prop.zip_code
                )
                if county_code is None:
                    raise ExternalAPIError("Census could not find this address.")
                prop.county_code = county_code
                prop.save(update_fields=["county_code"])
                result["county_code"] = county_code

            rent, area = get_fair_market_rent(
                prop.county_code, prop.zip_code, prop.num_bedrooms
            )
        except ExternalAPIError as exc:
            # Census or HUD is down: still 200, with a clear message instead of a 500.
            # Safe to send to the browser only because ExternalAPIError messages are fixed text
            # in services.py. Never put request data (headers, token) in one.
            result["message"] = str(exc)
        else:
            result["fair_market_rent"] = money(rent)
            result["difference"] = money(prop.monthly_rent - rent)
            result["fmr_area"] = area
        return Response(result)


class MaintenanceRequestViewSet(viewsets.ModelViewSet):
    serializer_class = MaintenanceRequestSerializer
    permission_classes = [IsAuthenticated, MaintenanceRequestPermission]
    # docs/api.md has no PUT for requests, so PUT returns 405.
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        user = self.request.user
        # Ownership rule first: these are the only rows this user may ever see.
        if user.role == "landlord":
            queryset = MaintenanceRequest.objects.filter(property__owner=user)
        else:
            queryset = MaintenanceRequest.objects.filter(submitted_by=user)

        # Optional filters (docs/api.md) apply to the list only, so a detail URL never changes.
        # They narrow the rows above; they can never add rows the user doesn't own.
        if self.action == "list":
            status = self.request.query_params.get("status")
            if status:
                queryset = queryset.filter(status=status)

            # ?property= is landlord-only. Anything that isn't a plain number matches nothing.
            # (isdecimal, not isdigit: isdigit also accepts characters like "²" that int() rejects.)
            property_id = self.request.query_params.get("property")
            if property_id and user.role == "landlord":
                if property_id.isdecimal():
                    queryset = queryset.filter(property_id=property_id)
                else:
                    queryset = queryset.none()
        return queryset

    def perform_create(self, serializer):
        user = self.request.user
        # A tenant whose property was deleted (SET_NULL) has nowhere to file a request.
        if user.property is None:
            raise ValidationError({"property": "You are not linked to a property."})
        # The server sets these three; anything the browser sent for them is overridden.
        serializer.save(
            submitted_by=user,
            property=user.property,
            status=MaintenanceRequest.Status.OPEN,
        )
