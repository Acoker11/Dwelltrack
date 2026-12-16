from rest_framework import serializers
from .models import Property, MaintenanceRequest

# The 50 states plus DC. The frontend dropdown has its own copy (src/usStates.js).
US_STATE_CODES = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN",
    "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH",
    "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT",
    "VT", "VA", "WA", "WV", "WI", "WY",
}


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

    def validate_state(self, value):
        # Store codes the same way every time: "il " becomes "IL".
        code = value.strip().upper()
        if code not in US_STATE_CODES:
            raise serializers.ValidationError("Enter a valid 2-letter US state code, like IL.")
        return code
        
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