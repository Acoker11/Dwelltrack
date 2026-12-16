from rest_framework import viewsets
from .models import Property, MaintenanceRequest
from .serializers import PropertySerializer, MaintenanceRequestSerializer

class PropertyViewSet(viewsets.ModelViewSet):
    serializer_class = PropertySerializer
    
    def get_queryset(self):
        return Property.objects.filter(owner=self.request.user)
    
    def perform_create(self, serializers):
        serializers.save(owner=self.request.user)

class MaintenanceRequestViewSet(viewsets.ModelViewSet):
    serializer_class = MaintenanceRequestSerializer
    
    def get_queryset(self):
        user = self.request.user
        if user.role == "landlord":
            return MaintenanceRequest.objects.filter(property__owner=user)
        return MaintenanceRequest.objects.filter(submitted_by=user)
    
    def perform_create(self, serializers):
        user = self.request.user
        serializers.save(
            submitted_by=user,
            property=user.property,
        )
    
