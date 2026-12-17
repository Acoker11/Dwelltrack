from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from properties.models import Property

from .models import User


class AuthTestCase(APITestCase):
    # Throttle counters live in the cache. These tests make many register/login calls from the same
    # IP, so they must not use the real Redis (counters would pile up and survive between runs).
    # Each test gets a fresh in-memory cache instead, restored afterwards.
    def setUp(self):
        super().setUp()
        override = override_settings(
            CACHES={'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}}
        )
        override.enable()
        self.addCleanup(override.disable)
        cache.clear()


REGISTER_URL = '/api/auth/register/'
LOGIN_URL = '/api/auth/login/'
LOGOUT_URL = '/api/auth/logout/'
ME_URL = '/api/auth/me/'

PASSWORD = 'Str0ng-Pass-9271'


def make_user(email, role='landlord', **extra):
    return User.objects.create_user(
        email=email, password=PASSWORD, first_name='Test', last_name='User', role=role, **extra
    )


def make_property(owner, code='DT-TEST01'):
    # Give property_code ourselves so the tests do not depend on the code generator.
    return Property.objects.create(
        owner=owner, address='1 Oak St', city='Chicago', state='IL', zip_code='60601',
        num_bedrooms=2, monthly_rent='1400.00', rent_due_day=1, property_code=code,
    )


def register_data(**overrides):
    data = {
        'first_name': 'Maria', 'last_name': 'Santos', 'email': 'maria@example.com',
        'password': PASSWORD, 'confirm_password': PASSWORD, 'role': 'landlord',
    }
    data.update(overrides)
    return data


class RegisterTests(AuthTestCase):
    def test_landlord_registers(self):
        response = self.client.post(REGISTER_URL, register_data(), format='json')
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email='maria@example.com')
        self.assertEqual(user.role, 'landlord')
        self.assertIsNone(user.property)
        self.assertTrue(user.check_password(PASSWORD))  # stored hashed, not as plain text

    def test_response_never_contains_passwords(self):
        response = self.client.post(REGISTER_URL, register_data(), format='json')
        self.assertNotIn('password', response.data)
        self.assertNotIn('confirm_password', response.data)

    def test_tenant_with_valid_code_is_linked_to_property(self):
        prop = make_property(make_user('landlord@example.com'))
        data = register_data(role='tenant', property_code='DT-TEST01')
        response = self.client.post(REGISTER_URL, data, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(User.objects.get(email='maria@example.com').property, prop)

    def test_tenant_without_code_is_rejected(self):
        response = self.client.post(REGISTER_URL, register_data(role='tenant'), format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('property_code', response.data)

    def test_tenant_with_wrong_code_is_rejected(self):
        make_property(make_user('landlord@example.com'))
        data = register_data(role='tenant', property_code='DT-WRONG1')
        response = self.client.post(REGISTER_URL, data, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(email='maria@example.com').exists())

    def test_landlord_property_code_is_ignored(self):
        make_property(make_user('landlord@example.com'))
        response = self.client.post(REGISTER_URL, register_data(property_code='DT-TEST01'), format='json')
        self.assertEqual(response.status_code, 201)
        self.assertIsNone(User.objects.get(email='maria@example.com').property)

    def test_passwords_must_match(self):
        response = self.client.post(REGISTER_URL, register_data(confirm_password='different'), format='json')
        self.assertEqual(response.status_code, 400)

    def test_duplicate_email_is_rejected(self):
        make_user('maria@example.com')
        response = self.client.post(REGISTER_URL, register_data(), format='json')
        self.assertEqual(response.status_code, 400)

    def test_weak_password_is_rejected(self):
        data = register_data(password='12345678', confirm_password='12345678')
        response = self.client.post(REGISTER_URL, data, format='json')
        self.assertEqual(response.status_code, 400)

    def test_invalid_role_is_rejected(self):
        response = self.client.post(REGISTER_URL, register_data(role='admin'), format='json')
        self.assertEqual(response.status_code, 400)

    def test_missing_name_is_rejected(self):
        response = self.client.post(REGISTER_URL, register_data(first_name=''), format='json')
        self.assertEqual(response.status_code, 400)

    def test_bad_token_in_header_does_not_block_registration(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer not-a-real-token')
        response = self.client.post(REGISTER_URL, register_data(), format='json')
        self.assertEqual(response.status_code, 201)

    def test_missing_role_is_rejected(self):
        data = register_data()
        del data['role']
        response = self.client.post(REGISTER_URL, data, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('role', response.data)

    def test_invalid_email_is_rejected(self):
        response = self.client.post(REGISTER_URL, register_data(email='not-an-email'), format='json')
        self.assertEqual(response.status_code, 400)

    def test_password_too_similar_to_email_is_rejected(self):
        data = register_data(password='maria@example.com', confirm_password='maria@example.com')
        response = self.client.post(REGISTER_URL, data, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('password', response.data)

    def test_property_in_body_is_ignored_for_landlord(self):
        prop = make_property(make_user('landlord@example.com'))
        response = self.client.post(REGISTER_URL, register_data(property=prop.pk), format='json')
        self.assertEqual(response.status_code, 201)
        self.assertIsNone(User.objects.get(email='maria@example.com').property)

    def test_tenant_cannot_choose_property_by_id(self):
        landlord = make_user('landlord@example.com')
        make_property(landlord, code='DT-TEST01')
        other = make_property(landlord, code='DT-TEST02')
        data = register_data(role='tenant', property_code='DT-TEST01', property=other.pk)
        self.assertEqual(self.client.post(REGISTER_URL, data, format='json').status_code, 201)
        self.assertEqual(User.objects.get(email='maria@example.com').property.property_code, 'DT-TEST01')

    def test_email_is_stored_in_lowercase(self):
        response = self.client.post(REGISTER_URL, register_data(email='Maria@Example.COM'), format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['email'], 'maria@example.com')
        self.assertTrue(User.objects.filter(email='maria@example.com').exists())

    def test_duplicate_email_with_different_case_is_rejected(self):
        make_user('maria@example.com')
        response = self.client.post(REGISTER_URL, register_data(email='MARIA@example.com'), format='json')
        self.assertEqual(response.status_code, 400)


class RegisterExtraTests(AuthTestCase):
    def test_property_code_is_case_insensitive(self):
        prop = make_property(make_user('landlord@example.com'), code='DT-TEST01')
        data = register_data(role='tenant', property_code='  dt-test01 ')
        self.assertEqual(self.client.post(REGISTER_URL, data, format='json').status_code, 201)
        self.assertEqual(User.objects.get(email='maria@example.com').property, prop)

    def test_non_object_body_returns_400(self):
        self.assertEqual(self.client.post(REGISTER_URL, [], format='json').status_code, 400)


class CreateUserEmailTests(AuthTestCase):
    def test_create_user_lowercases_the_whole_email(self):
        user = User.objects.create_user(
            email='Maria@Example.com', password=PASSWORD, first_name='M', last_name='S', role='landlord'
        )
        self.assertEqual(user.email, 'maria@example.com')

    def test_user_created_outside_the_api_can_log_in(self):
        User.objects.create_user(
            email='Maria@Example.com', password=PASSWORD, first_name='M', last_name='S', role='landlord'
        )
        response = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': PASSWORD}, format='json')
        self.assertEqual(response.status_code, 200)


class PasswordWhitespaceTests(AuthTestCase):
    def test_password_with_trailing_space_can_log_in(self):
        # DRF's CharField trims spaces by default; login must see the same password that was stored.
        spaced = PASSWORD + ' '
        data = register_data(password=spaced, confirm_password=spaced)
        self.assertEqual(self.client.post(REGISTER_URL, data, format='json').status_code, 201)
        response = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': spaced}, format='json')
        self.assertEqual(response.status_code, 200)


class LoginTests(AuthTestCase):
    def setUp(self):
        super().setUp()
        make_user('maria@example.com')

    def test_login_returns_tokens(self):
        response = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': PASSWORD}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)

    def test_wrong_password_returns_401(self):
        response = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': 'nope'}, format='json')
        self.assertEqual(response.status_code, 401)

    def test_unknown_email_returns_401(self):
        response = self.client.post(LOGIN_URL, {'email': 'nobody@example.com', 'password': PASSWORD}, format='json')
        self.assertEqual(response.status_code, 401)

    def test_inactive_user_cannot_log_in(self):
        User.objects.filter(email='maria@example.com').update(is_active=False)
        response = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': PASSWORD}, format='json')
        self.assertEqual(response.status_code, 401)

    def test_missing_fields_return_400(self):
        self.assertEqual(self.client.post(LOGIN_URL, {}, format='json').status_code, 400)
        self.assertEqual(self.client.post(LOGIN_URL, {'email': 'maria@example.com'}, format='json').status_code, 400)

    def test_login_works_with_different_email_case(self):
        response = self.client.post(LOGIN_URL, {'email': 'MARIA@Example.com', 'password': PASSWORD}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('access', response.data)


class MeTests(AuthTestCase):
    def setUp(self):
        super().setUp()
        self.user = make_user('maria@example.com', role='tenant')
        self.other = make_user('other@example.com')

    def test_logged_out_returns_401(self):
        self.assertEqual(self.client.get(ME_URL).status_code, 401)
        self.assertEqual(self.client.patch(ME_URL, {'first_name': 'X'}, format='json').status_code, 401)

    def test_get_returns_own_account_without_password(self):
        self.client.force_authenticate(self.user)
        response = self.client.get(ME_URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['email'], 'maria@example.com')
        self.assertNotIn('password', response.data)

    def test_patch_updates_own_name_and_email(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch(ME_URL, {'first_name': 'Maria', 'email': 'new@example.com'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, 'Maria')
        self.assertEqual(self.user.email, 'new@example.com')
        # Nobody else's account was touched.
        self.other.refresh_from_db()
        self.assertEqual(self.other.email, 'other@example.com')

    def test_patch_cannot_change_role_or_property(self):
        prop = make_property(self.other)
        self.client.force_authenticate(self.user)
        self.client.patch(ME_URL, {'role': 'landlord', 'property': prop.pk}, format='json')
        self.user.refresh_from_db()
        self.assertEqual(self.user.role, 'tenant')
        self.assertIsNone(self.user.property)

    def test_patch_password_is_hashed_and_works_for_login(self):
        self.client.force_authenticate(self.user)
        new = 'An0ther-Str0ng-Pass'
        response = self.client.patch(
            ME_URL, {'password': new, 'confirm_password': new, 'current_password': PASSWORD}, format='json'
        )
        self.assertEqual(response.status_code, 200)
        self.assertNotIn('password', response.data)
        self.assertNotIn('current_password', response.data)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(new))
        # The new password logs in; the old one no longer does.
        self.client.force_authenticate(None)
        good = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': new}, format='json')
        self.assertEqual(good.status_code, 200)
        old = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': PASSWORD}, format='json')
        self.assertEqual(old.status_code, 401)

    def test_patch_password_without_current_password_is_rejected(self):
        self.client.force_authenticate(self.user)
        new = 'An0ther-Str0ng-Pass'
        response = self.client.patch(ME_URL, {'password': new, 'confirm_password': new}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('current_password', response.data)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(PASSWORD))

    def test_patch_password_with_wrong_current_password_is_rejected(self):
        self.client.force_authenticate(self.user)
        new = 'An0ther-Str0ng-Pass'
        response = self.client.patch(
            ME_URL, {'password': new, 'confirm_password': new, 'current_password': 'Wr0ng-Pass-1234'}, format='json'
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('current_password', response.data)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(PASSWORD))

    def test_patch_name_does_not_need_current_password(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch(ME_URL, {'first_name': 'Maria'}, format='json')
        self.assertEqual(response.status_code, 200)

    def test_patch_name_of_only_spaces_is_rejected(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.patch(ME_URL, {'first_name': '   '}, format='json').status_code, 400)

    def test_patch_non_object_body_returns_400(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.patch(ME_URL, [], format='json').status_code, 400)

    def test_patch_password_mismatch_is_rejected(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch(
            ME_URL, {'password': 'An0ther-Str0ng-Pass', 'confirm_password': 'x', 'current_password': PASSWORD},
            format='json',
        )
        self.assertEqual(response.status_code, 400)

    def test_patch_password_without_confirm_is_rejected(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch(
            ME_URL, {'password': 'An0ther-Str0ng-Pass', 'current_password': PASSWORD}, format='json'
        )
        self.assertEqual(response.status_code, 400)

    def test_patch_duplicate_email_is_rejected(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch(ME_URL, {'email': 'other@example.com'}, format='json')
        self.assertEqual(response.status_code, 400)

    def test_put_is_not_allowed(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.put(ME_URL, {}, format='json').status_code, 405)

    def test_patch_blank_name_is_rejected(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.patch(ME_URL, {'first_name': ''}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(ME_URL, {'last_name': ''}, format='json').status_code, 400)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, 'Test')

    def test_patch_weak_password_is_rejected(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch(
            ME_URL, {'password': '12345678', 'confirm_password': '12345678', 'current_password': PASSWORD},
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(PASSWORD))  # the old password still works

    def test_patch_invalid_email_is_rejected(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.patch(ME_URL, {'email': 'not-an-email'}, format='json').status_code, 400)

    def test_patch_email_is_lowercased(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch(ME_URL, {'email': 'New@Example.COM'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.email, 'new@example.com')

    def test_patch_duplicate_email_with_different_case_is_rejected(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.patch(ME_URL, {'email': 'OTHER@example.com'}, format='json').status_code, 400)

    def test_patch_own_email_again_is_allowed(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.patch(ME_URL, {'email': 'maria@example.com'}, format='json').status_code, 200)


class LogoutTests(AuthTestCase):
    def setUp(self):
        super().setUp()
        make_user('maria@example.com')
        make_user('other@example.com')

    def login(self, email):
        response = self.client.post(LOGIN_URL, {'email': email, 'password': PASSWORD}, format='json')
        return response.data['access'], response.data['refresh']

    def test_logged_out_returns_401(self):
        self.assertEqual(self.client.post(LOGOUT_URL, {'refresh': 'x'}, format='json').status_code, 401)

    def test_logout_blacklists_refresh_token(self):
        access, refresh = self.login('maria@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        self.assertEqual(self.client.post(LOGOUT_URL, {'refresh': refresh}, format='json').status_code, 204)
        # A fresh login still works...
        response = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': PASSWORD}, format='json')
        self.assertEqual(response.status_code, 200)
        # ...but the blacklisted refresh token is rejected if it is used again.
        self.assertEqual(self.client.post(LOGOUT_URL, {'refresh': refresh}, format='json').status_code, 400)

    def test_missing_refresh_returns_400(self):
        access, _ = self.login('maria@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        self.assertEqual(self.client.post(LOGOUT_URL, {}, format='json').status_code, 400)

    def test_garbage_refresh_returns_400(self):
        access, _ = self.login('maria@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        self.assertEqual(self.client.post(LOGOUT_URL, {'refresh': 'garbage'}, format='json').status_code, 400)

    def test_non_object_body_returns_400(self):
        access, _ = self.login('maria@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        self.assertEqual(self.client.post(LOGOUT_URL, [], format='json').status_code, 400)

    def test_access_token_in_refresh_field_returns_400(self):
        access, _ = self.login('maria@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        self.assertEqual(self.client.post(LOGOUT_URL, {'refresh': access}, format='json').status_code, 400)

    def test_failed_logout_does_not_blacklist_the_other_token(self):
        access, _ = self.login('maria@example.com')
        _, other_refresh = self.login('other@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        self.client.post(LOGOUT_URL, {'refresh': other_refresh}, format='json')
        self.client.credentials()
        self.assertEqual(self.client.post('/api/auth/token/refresh/', {'refresh': other_refresh}, format='json').status_code, 200)

    def test_cannot_blacklist_another_users_token(self):
        access, _ = self.login('maria@example.com')
        _, other_refresh = self.login('other@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        self.assertEqual(self.client.post(LOGOUT_URL, {'refresh': other_refresh}, format='json').status_code, 400)


REFRESH_URL = '/api/auth/token/refresh/'


class TokenRefreshTests(AuthTestCase):
    def setUp(self):
        super().setUp()
        make_user('maria@example.com')
        response = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': PASSWORD}, format='json')
        self.access = response.data['access']
        self.refresh = response.data['refresh']

    def test_valid_refresh_returns_new_access_token(self):
        response = self.client.post(REFRESH_URL, {'refresh': self.refresh}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('access', response.data)
        # The new access token really works.
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {response.data["access"]}')
        self.assertEqual(self.client.get(ME_URL).status_code, 200)

    def test_refresh_needs_no_login(self):
        # Public: the access token may already have expired when the browser asks for a new one.
        self.client.credentials()  # no Authorization header
        self.assertEqual(self.client.post(REFRESH_URL, {'refresh': self.refresh}, format='json').status_code, 200)

    def test_garbage_refresh_returns_401(self):
        self.assertEqual(self.client.post(REFRESH_URL, {'refresh': 'garbage'}, format='json').status_code, 401)

    def test_missing_refresh_returns_400(self):
        self.assertEqual(self.client.post(REFRESH_URL, {}, format='json').status_code, 400)

    def test_access_token_cannot_be_used_as_refresh(self):
        self.assertEqual(self.client.post(REFRESH_URL, {'refresh': self.access}, format='json').status_code, 401)

    def test_blacklisted_refresh_returns_401_after_logout(self):
        # This is the real proof that logout works: the refresh token is dead afterwards.
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.access}')
        self.assertEqual(self.client.post(LOGOUT_URL, {'refresh': self.refresh}, format='json').status_code, 204)
        self.client.credentials()
        self.assertEqual(self.client.post(REFRESH_URL, {'refresh': self.refresh}, format='json').status_code, 401)

    def test_access_token_lifetime_is_30_minutes(self):
        from rest_framework_simplejwt.tokens import AccessToken
        token = AccessToken(self.access)
        self.assertEqual(token['exp'] - token['iat'], 30 * 60)

    def test_refresh_token_lifetime_is_1_day(self):
        from rest_framework_simplejwt.tokens import RefreshToken
        token = RefreshToken(self.refresh)
        self.assertEqual(token['exp'] - token['iat'], 24 * 60 * 60)
