from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from properties.models import Property

from .models import User

# AbstractUser allows blank names, but our schema says they are required.
NAME_KWARGS = {
    'first_name': {'required': True, 'allow_blank': False},
    'last_name': {'required': True, 'allow_blank': False},
}


def clean_email(value, instance=None):
    # Emails are stored in lowercase, so Maria@x.com and maria@x.com are the same person.
    email = value.lower()
    others = User.objects.filter(email__iexact=email)
    if instance is not None:
        others = others.exclude(pk=instance.pk)  # your own current email is not a duplicate
    if others.exists():
        raise serializers.ValidationError('A user with this email already exists.')
    return email


class RegisterSerializer(serializers.ModelSerializer):
    # write_only: the browser can send these, but they are never put in a response.
    password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)
    # Not a User field (the User stores a link to a property, not its code), so we declare it by hand.
    property_code = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = [
            'id', 'first_name', 'last_name', 'email',
            'password', 'confirm_password', 'role', 'property_code', 'property',
        ]
        # The server decides these, never the browser.
        read_only_fields = ['id', 'property']
        extra_kwargs = NAME_KWARGS

    def validate_email(self, value):
        return clean_email(value)

    def validate(self, attrs):
        # Rules that involve more than one field go here.
        if attrs['password'] != attrs['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})

        # Runs the validators from AUTH_PASSWORD_VALIDATORS. Passing a user lets Django also
        # reject passwords that are too similar to the email or name.
        user = User(email=attrs['email'], first_name=attrs['first_name'], last_name=attrs['last_name'])
        try:
            password_validation.validate_password(attrs['password'], user)
        except DjangoValidationError as error:
            raise serializers.ValidationError({'password': list(error.messages)})

        if attrs['role'] == User.Role.TENANT:
            # Codes are generated in uppercase, so uppercase what was typed before looking it up.
            code = attrs.get('property_code', '').strip().upper()
            if not code:
                raise serializers.ValidationError(
                    {'property_code': 'A property code is required for tenants.'}
                )
            try:
                # Remember the property so create() can link the tenant to it.
                attrs['property'] = Property.objects.get(property_code=code)
            except Property.DoesNotExist:
                raise serializers.ValidationError(
                    {'property_code': 'That property code is not valid.'}
                )
        return attrs

    def create(self, validated_data):
        # These two are not User fields. Landlords' property_code is simply ignored.
        validated_data.pop('confirm_password')
        validated_data.pop('property_code', None)
        # create_user (our UserManager) hashes the password before saving.
        return User.objects.create_user(**validated_data)


class UserSerializer(serializers.ModelSerializer):
    # Optional: only needed when the user wants to change their password.
    password = serializers.CharField(write_only=True, required=False)
    confirm_password = serializers.CharField(write_only=True, required=False)
    # Proves it's really the account owner (not someone at an unlocked laptop) changing the password.
    current_password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = User
        fields = [
            'id', 'first_name', 'last_name', 'email', 'role', 'property',
            'password', 'confirm_password', 'current_password',
        ]
        # A user can never change their own role or property through this endpoint.
        read_only_fields = ['id', 'role', 'property']
        extra_kwargs = NAME_KWARGS

    def validate_email(self, value):
        return clean_email(value, self.instance)

    def validate_password(self, value):
        password_validation.validate_password(value, self.instance)
        return value

    def validate(self, attrs):
        # If either password field is sent, both must be sent and match.
        if 'password' in attrs or 'confirm_password' in attrs:
            if attrs.get('password') != attrs.get('confirm_password'):
                raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
            current = attrs.get('current_password')
            if not current:
                raise serializers.ValidationError({'current_password': 'Required to change your password.'})
            # check_password hashes what was typed and compares it to the stored hash.
            if not self.instance.check_password(current):
                raise serializers.ValidationError({'current_password': 'Current password is incorrect.'})
        return attrs

    def update(self, instance, validated_data):
        validated_data.pop('confirm_password', None)
        validated_data.pop('current_password', None)
        password = validated_data.pop('password', None)
        if password:
            # set_password hashes it; super().update() below saves the user.
            instance.set_password(password)
        return super().update(instance, validated_data)


class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        # Emails are stored in lowercase, so lowercase what was typed before checking the login.
        attrs[self.username_field] = attrs[self.username_field].lower()
        return super().validate(attrs)


class LogoutSerializer(serializers.Serializer):
    # Checks the body is an object with a "refresh" text value; anything else is a 400.
    refresh = serializers.CharField()
