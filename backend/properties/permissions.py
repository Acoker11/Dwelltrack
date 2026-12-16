from rest_framework.permissions import SAFE_METHODS, BasePermission

from accounts.models import User
from .models import MaintenanceRequest


class IsLandlordOrReadOnly(BasePermission):
    # Properties: any logged-in user may read; only landlords may create, update or delete.
    # Which properties they can see is decided by get_queryset (another user's → 404).
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return request.user.role == User.Role.LANDLORD


class IsLandlord(BasePermission):
    # Landlords only, even for reads (IsLandlordOrReadOnly lets tenants read).
    # Used on endpoints like fair-market-rent. A tenant gets 403.
    def has_permission(self, request, view):
        return request.user.role == User.Role.LANDLORD


class MaintenanceRequestPermission(BasePermission):
    TENANT_FIELDS = {"subject", "description", "priority"}
    LANDLORD_FIELDS = {"status"}

    def has_permission(self, request, view):
        # Runs before any object is loaded. Only tenants create or delete requests.
        if request.method in ("POST", "DELETE"):
            return request.user.role == User.Role.TENANT
        return True

    def has_object_permission(self, request, view, obj):
        # Runs after get_object() found the request in this user's queryset.
        if request.method in SAFE_METHODS:
            return True
        # The field names the browser sent. A non-object body is left for the serializer (400).
        sent = set(request.data.keys()) if isinstance(request.data, dict) else set()
        if request.user.role == User.Role.TENANT:
            # Tenants edit or delete only while open, and never send status.
            if obj.status != MaintenanceRequest.Status.OPEN:
                return False
            return sent <= self.TENANT_FIELDS
        # Landlords may only change status.
        return sent <= self.LANDLORD_FIELDS
