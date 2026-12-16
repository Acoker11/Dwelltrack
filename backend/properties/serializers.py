from rest_framework import serializers
from .models import Property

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