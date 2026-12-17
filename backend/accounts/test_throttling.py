import os
from unittest import skipIf
from unittest.mock import patch

from django.conf import settings
from redis.exceptions import ConnectionError as RedisConnectionError
from rest_framework.throttling import SimpleRateThrottle
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from .tests import (
    LOGIN_URL, LOGOUT_URL, ME_URL, PASSWORD, REGISTER_URL, AuthTestCase, make_user, register_data,
)

REFRESH_URL = '/api/auth/token/refresh/'
PROPERTIES_URL = '/api/properties/'

# Tiny limits so a test needs only a few requests. DRF copies the rates into a class attribute
# when it is imported, so override_settings would be too late: we patch that dict in place instead.
TEST_RATES = {'auth': '3/min', 'user': '3/day'}


class ThrottleTestCase(AuthTestCase):
    def setUp(self):
        super().setUp()  # fresh in-memory cache, so every test starts with empty counters
        patcher = patch.dict(SimpleRateThrottle.THROTTLE_RATES, TEST_RATES)
        patcher.start()
        self.addCleanup(patcher.stop)

    def bad_login(self, **extra):
        # A wrong password: 401 while allowed, 429 once throttled. Both count towards the limit.
        return self.client.post(
            LOGIN_URL, {'email': 'nobody@example.com', 'password': 'wrong'}, format='json', **extra
        )

    def login_as(self, user):
        # Build a token directly so setting up a test does not use up the auth limit.
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {AccessToken.for_user(user)}')


class AuthThrottleTests(ThrottleTestCase):
    def test_login_is_throttled_after_the_limit(self):
        for _ in range(3):
            self.assertEqual(self.bad_login().status_code, 401)
        response = self.bad_login()
        self.assertEqual(response.status_code, 429)
        self.assertIn('Retry-After', response)  # the header tells the client how many seconds to wait
        # The body matches what docs/api.md shows.
        self.assertIn('Request was throttled', response.json()['detail'])

    def test_register_is_throttled_after_the_limit(self):
        for _ in range(3):
            # Missing every field: 400 each time, but each one still counts.
            self.assertEqual(self.client.post(REGISTER_URL, {}, format='json').status_code, 400)
        self.assertEqual(self.client.post(REGISTER_URL, register_data(), format='json').status_code, 429)

    def test_token_refresh_is_throttled_after_the_limit(self):
        for _ in range(3):
            self.assertEqual(self.client.post(REFRESH_URL, {'refresh': 'garbage'}, format='json').status_code, 401)
        self.assertEqual(self.client.post(REFRESH_URL, {'refresh': 'garbage'}, format='json').status_code, 429)

    def test_register_login_and_refresh_share_one_limit(self):
        self.bad_login()
        self.bad_login()
        self.client.post(REGISTER_URL, {}, format='json')
        # Three calls used up the shared "auth" limit, so refresh is blocked too.
        self.assertEqual(self.client.post(REFRESH_URL, {'refresh': 'garbage'}, format='json').status_code, 429)

    def test_a_different_ip_is_not_throttled(self):
        for _ in range(4):
            self.bad_login(REMOTE_ADDR='10.0.0.1')
        self.assertEqual(self.bad_login(REMOTE_ADDR='10.0.0.1').status_code, 429)
        self.assertEqual(self.bad_login(REMOTE_ADDR='10.0.0.2').status_code, 401)

    def test_a_correct_login_still_works_within_the_limit(self):
        make_user('maria@example.com')
        response = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': PASSWORD}, format='json')
        self.assertEqual(response.status_code, 200)


class AuthThrottleDoesNotAffectOtherEndpointsTests(ThrottleTestCase):
    def test_other_endpoints_still_work_when_the_auth_limit_is_used_up(self):
        user = make_user('maria@example.com')
        refresh = RefreshToken.for_user(user)
        self.login_as(user)

        for _ in range(4):
            self.bad_login()
        self.assertEqual(self.bad_login().status_code, 429)  # auth really is blocked

        # ...but the rest of the API is untouched.
        self.assertEqual(self.client.get(PROPERTIES_URL).status_code, 200)
        self.assertEqual(self.client.get(ME_URL).status_code, 200)
        self.assertEqual(self.client.post(LOGOUT_URL, {'refresh': str(refresh)}, format='json').status_code, 204)

    def test_the_user_limit_does_not_block_login(self):
        user = make_user('maria@example.com')
        self.login_as(user)
        for _ in range(3):
            self.assertEqual(self.client.get(PROPERTIES_URL).status_code, 200)
        self.assertEqual(self.client.get(PROPERTIES_URL).status_code, 429)  # user limit used up

        self.client.credentials()  # logged out
        response = self.client.post(LOGIN_URL, {'email': 'maria@example.com', 'password': PASSWORD}, format='json')
        self.assertEqual(response.status_code, 200)


class UserThrottleTests(ThrottleTestCase):
    def test_a_user_is_throttled_after_the_limit(self):
        self.login_as(make_user('maria@example.com'))
        for _ in range(3):
            self.assertEqual(self.client.get(PROPERTIES_URL).status_code, 200)
        response = self.client.get(PROPERTIES_URL)
        self.assertEqual(response.status_code, 429)
        self.assertIn('Retry-After', response)
        self.assertIn('Request was throttled', response.json()['detail'])

    def test_the_limit_is_per_user(self):
        maria = make_user('maria@example.com')
        sam = make_user('sam@example.com')
        self.login_as(maria)
        for _ in range(4):
            self.client.get(PROPERTIES_URL)
        self.assertEqual(self.client.get(PROPERTIES_URL).status_code, 429)  # Maria is blocked

        self.login_as(sam)  # same IP, different user
        self.assertEqual(self.client.get(PROPERTIES_URL).status_code, 200)

    def test_logged_out_requests_get_401_not_429(self):
        # Authentication and permissions run before throttling, so these are never counted.
        for _ in range(6):
            self.assertEqual(self.client.get(PROPERTIES_URL).status_code, 401)


class FailOpenTests(ThrottleTestCase):
    class BrokenCache:
        # Acts like Redis being down: every call raises.
        def get(self, *args, **kwargs):
            raise RedisConnectionError('Redis is down')

        set = get

    def test_requests_still_work_when_redis_is_down(self):
        self.login_as(make_user('maria@example.com'))
        with patch.object(SimpleRateThrottle, 'cache', self.BrokenCache()):
            self.assertEqual(self.client.get(PROPERTIES_URL).status_code, 200)  # user throttle
            self.assertEqual(self.bad_login().status_code, 401)  # auth throttle: not a 500


class ThrottleSettingsTests(AuthTestCase):
    # docker-compose always sets these variables (to the defaults), so skip only if they differ.
    @skipIf(os.environ.get('THROTTLE_AUTH_RATE', '20/min') != '20/min'
            or os.environ.get('THROTTLE_USER_RATE', '1000/day') != '1000/day',
            'rates are overridden by environment variables')
    def test_default_rates(self):
        rates = settings.REST_FRAMEWORK['DEFAULT_THROTTLE_RATES']
        self.assertEqual(rates['auth'], '20/min')
        self.assertEqual(rates['user'], '1000/day')
