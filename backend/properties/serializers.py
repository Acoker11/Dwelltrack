from rest_framework import serializers
from .models import Property, MaintenanceRequest
class PropertySerializer(serializers.ModelSerializer):
    class Meta:
        model = Property
        fields = [
            "id",
            "owner",
            "address",
            "city",
            "state",
            "zip_code",
            "square_feet",
            "num_bedrooms",
            "monthly_rent",
            "rent_due_day",
            "property_code",
            "county_code",
        ]
        
        read_only_fields = ["id", "owner", "property_code", "county_code"]
        
class MaintenanceRequestSerializer(serializers.ModelSerializer): 
    class Meta:
        model = MaintenanceRequest
        fields = [
            "subject",
            "description",
            "priority",
            "id",
            "property",
            "submitted_by",
            "status",
            "submit_time",
            "resolved_time",
        ]    
        
        read_only_fields = ["id", "property", "submitted_by", "submit_time", "resolved_time"]