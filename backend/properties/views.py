from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated

from accounts.models import User
from .models import Property, MaintenanceRequest
from .permissions import IsLandlordOrReadOnly, MaintenanceRequestPermission
from .serializers import PropertySerializer, MaintenanceRequestSerializer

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

    def perform_create(self, serializers):
        serializers.save(owner=self.request.user)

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

    def perform_create(self, serializers):
        user = self.request.user
        # A tenant whose property was deleted (SET_NULL) has nowhere to file a request.
        if user.property is None:
            raise ValidationError({"property": "You are not linked to a property."})
        # The server sets these three; anything the browser sent for them is overridden.
        serializers.save(
            submitted_by=user,
            property=user.property,
            status=MaintenanceRequest.Status.OPEN,
        )
