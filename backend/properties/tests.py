from decimal import Decimal
from unittest.mock import patch

import requests
from django.core.cache import cache
from django.test import SimpleTestCase, override_settings
from redis.exceptions import ConnectionError as RedisConnectionError
from rest_framework.test import APITestCase

from accounts.models import User
from . import services
from .models import MaintenanceRequest, Property
from .services import ExternalAPIError, geocode_county, get_fair_market_rent

PROPERTIES_URL = "/api/properties/"
REQUESTS_URL = "/api/maintenance-requests/"


def make_user(email, role, prop=None):
    return User.objects.create_user(
        email=email, password="Str0ng-Pass-9271", first_name="Test", last_name="User",
        role=role, property=prop,
    )


def make_property(owner, address="1 Oak St"):
    return Property.objects.create(
        owner=owner, address=address, city="Chicago", state="IL", zip_code="60601",
        num_bedrooms=2, monthly_rent="1400.00", rent_due_day=1,
    )


def make_request(prop, tenant, status="open"):
    return MaintenanceRequest.objects.create(
        property=prop, submitted_by=tenant, subject="Leaky faucet",
        description="Drips all day.", status=status,
    )


def detail(url, obj):
    return f"{url}{obj.pk}/"


PROPERTY_DATA = {
    "address": "9 Elm St", "city": "Chicago", "state": "IL", "zip_code": "60602",
    "num_bedrooms": 3, "monthly_rent": "1800.00", "rent_due_day": 5,
}


TEST_TOKEN = "test-token-not-real"
HUD_URL_START = "https://www.huduser.gov/hudapi/public/fmr/data/"


class FakeResponse:
    """Stands in for the object requests.get() returns."""

    def __init__(self, payload, status_code=200):
        self.payload = payload
        self.status_code = status_code

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError("bad status")

    def json(self):
        return self.payload


def census_payload(geoid="17031"):
    return {"result": {"addressMatches": [{"geographies": {"Counties": [{"GEOID": geoid}]}}]}}


CENSUS_NO_MATCH = {"result": {"addressMatches": []}}


def hud_entry(zip_code, two_bedroom):
    entry = {
        "Efficiency": 1000, "One-Bedroom": 1200, "Two-Bedroom": two_bedroom,
        "Three-Bedroom": 1900, "Four-Bedroom": 2100,
    }
    if zip_code is not None:
        entry["zip_code"] = zip_code
    return entry


# Like Cook County: one entry per zip code, plus "MSA level". Numbers, not strings.
def hud_payload():
    return {"data": {"smallarea_status": "1", "basicdata": [
        hud_entry("60601", 1550), hud_entry("60602", 1600), hud_entry("MSA level", 1500),
    ]}}


class MockedAPIsMixin:
    """Every Census and HUD call in these tests goes to fake_get. No real network, ever.

    Set self.census_result / self.hud_result to a payload dict, or to an exception to raise.
    """

    def setUp(self):
        super().setUp()
        # In-memory cache (not Redis) and a fake token, restored after each test.
        override = override_settings(
            CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
            HUD_API_TOKEN=TEST_TOKEN,
        )
        override.enable()
        self.addCleanup(override.disable)
        cache.clear()

        self.census_result = census_payload()
        self.hud_result = hud_payload()
        patcher = patch("properties.services.requests.get", side_effect=self.fake_get)
        self.mock_get = patcher.start()
        self.addCleanup(patcher.stop)

    def fake_get(self, url, **kwargs):
        if url == services.CENSUS_URL:
            result = self.census_result
        elif url.startswith(HUD_URL_START):
            result = self.hud_result
        else:
            raise AssertionError(f"Unmocked URL: {url}")  # a test tried to reach the internet
        if isinstance(result, Exception):
            raise result
        return FakeResponse(result)

    def calls_to(self, url_start):
        return [c for c in self.mock_get.call_args_list if c.args[0].startswith(url_start)]

    @property
    def census_calls(self):
        return self.calls_to(services.CENSUS_URL)

    @property
    def hud_calls(self):
        return self.calls_to(HUD_URL_START)


class BaseSetup(MockedAPIsMixin, APITestCase):
    # Landlord A owns A1 (tenant T lives there); landlord B owns B1 (tenant U lives there).
    def setUp(self):
        super().setUp()
        self.landlord_a = make_user("a@example.com", "landlord")
        self.landlord_b = make_user("b@example.com", "landlord")
        self.a1 = make_property(self.landlord_a)
        self.b1 = make_property(self.landlord_b, address="2 Pine St")
        self.tenant_t = make_user("t@example.com", "tenant", self.a1)
        self.tenant_u = make_user("u@example.com", "tenant", self.b1)


class PropertyLandlordTests(BaseSetup):
    def test_logged_out_gets_401(self):
        self.assertEqual(self.client.get(PROPERTIES_URL).status_code, 401)

    def test_list_shows_only_own_properties(self):
        self.client.force_authenticate(self.landlord_a)
        response = self.client.get(PROPERTIES_URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual([p["id"] for p in response.data], [self.a1.pk])

    def test_create_sets_owner_and_generates_code(self):
        self.client.force_authenticate(self.landlord_a)
        response = self.client.post(PROPERTIES_URL, PROPERTY_DATA, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["owner"], self.landlord_a.pk)
        self.assertTrue(response.data["property_code"].startswith("DT-"))

    def test_create_invalid_data_returns_400(self):
        self.client.force_authenticate(self.landlord_a)
        data = {**PROPERTY_DATA, "rent_due_day": 40}
        self.assertEqual(self.client.post(PROPERTIES_URL, data, format="json").status_code, 400)

    def test_create_rejects_invalid_state(self):
        self.client.force_authenticate(self.landlord_a)
        # A full name, a made-up code, a 3-letter code and a blank are all rejected.
        for bad in ["Illinois", "XX", "ILL", ""]:
            response = self.client.post(PROPERTIES_URL, {**PROPERTY_DATA, "state": bad}, format="json")
            self.assertEqual(response.status_code, 400, bad)
            self.assertIn("state", response.data, bad)
        self.assertFalse(Property.objects.filter(address="9 Elm St").exists())

    def test_create_accepts_dc_and_normalizes_lowercase_state(self):
        self.client.force_authenticate(self.landlord_a)
        response = self.client.post(PROPERTIES_URL, {**PROPERTY_DATA, "state": " dc "}, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["state"], "DC")

    def test_update_rejects_invalid_state(self):
        self.client.force_authenticate(self.landlord_a)
        url = detail(PROPERTIES_URL, self.a1)
        self.assertEqual(self.client.patch(url, {"state": "Illinois"}, format="json").status_code, 400)
        self.a1.refresh_from_db()
        self.assertEqual(self.a1.state, "IL")  # unchanged
        self.assertEqual(self.client.patch(url, {"state": "TX"}, format="json").status_code, 200)

    def test_update_own_property(self):
        self.client.force_authenticate(self.landlord_a)
        response = self.client.patch(detail(PROPERTIES_URL, self.a1), {"monthly_rent": "1500.00"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.a1.refresh_from_db()
        self.assertEqual(str(self.a1.monthly_rent), "1500.00")

    def test_delete_own_property(self):
        self.client.force_authenticate(self.landlord_a)
        self.assertEqual(self.client.delete(detail(PROPERTIES_URL, self.a1)).status_code, 204)
        self.assertFalse(Property.objects.filter(pk=self.a1.pk).exists())

    def test_other_landlords_property_returns_404(self):
        self.client.force_authenticate(self.landlord_a)
        url = detail(PROPERTIES_URL, self.b1)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.patch(url, {"monthly_rent": "1.00"}, format="json").status_code, 404)
        self.assertEqual(self.client.delete(url).status_code, 404)
        self.assertTrue(Property.objects.filter(pk=self.b1.pk).exists())


class PropertyTenantTests(BaseSetup):
    def setUp(self):
        super().setUp()
        self.client.force_authenticate(self.tenant_t)

    def test_list_returns_only_linked_property(self):
        response = self.client.get(PROPERTIES_URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual([p["id"] for p in response.data], [self.a1.pk])

    def test_get_linked_property_shows_rent_and_due_day(self):
        response = self.client.get(detail(PROPERTIES_URL, self.a1))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["monthly_rent"], "1400.00")
        self.assertEqual(response.data["rent_due_day"], 1)

    def test_get_other_property_returns_404(self):
        self.assertEqual(self.client.get(detail(PROPERTIES_URL, self.b1)).status_code, 404)

    def test_create_returns_403(self):
        self.assertEqual(self.client.post(PROPERTIES_URL, PROPERTY_DATA, format="json").status_code, 403)
        self.assertEqual(Property.objects.count(), 2)

    def test_update_and_delete_return_403(self):
        url = detail(PROPERTIES_URL, self.a1)
        self.assertEqual(self.client.patch(url, {"monthly_rent": "1.00"}, format="json").status_code, 403)
        self.assertEqual(self.client.put(url, PROPERTY_DATA, format="json").status_code, 403)
        self.assertEqual(self.client.delete(url).status_code, 403)
        self.a1.refresh_from_db()
        self.assertEqual(str(self.a1.monthly_rent), "1400.00")


class RequestTenantTests(BaseSetup):
    def setUp(self):
        super().setUp()
        self.client.force_authenticate(self.tenant_t)

    def test_logged_out_gets_401(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(REQUESTS_URL).status_code, 401)

    def test_create_fills_property_and_submitted_by(self):
        data = {
            "subject": "Leaky faucet", "description": "Drips.", "priority": "urgent",
            # These are ignored: the server sets them.
            "property": self.b1.pk, "submitted_by": self.tenant_u.pk, "status": "resolved",
        }
        response = self.client.post(REQUESTS_URL, data, format="json")
        self.assertEqual(response.status_code, 201)
        req = MaintenanceRequest.objects.get(pk=response.data["id"])
        self.assertEqual(req.property, self.a1)
        self.assertEqual(req.submitted_by, self.tenant_t)
        self.assertEqual(req.status, "open")

    def test_create_missing_subject_returns_400(self):
        response = self.client.post(REQUESTS_URL, {"description": "Drips."}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_tenant_without_property_gets_400(self):
        homeless = make_user("h@example.com", "tenant")
        self.client.force_authenticate(homeless)
        response = self.client.post(REQUESTS_URL, {"subject": "x", "description": "y"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_list_shows_only_own_requests(self):
        mine = make_request(self.a1, self.tenant_t)
        make_request(self.b1, self.tenant_u)
        response = self.client.get(REQUESTS_URL)
        self.assertEqual([r["id"] for r in response.data], [mine.pk])

    def test_other_tenants_request_returns_404(self):
        theirs = make_request(self.b1, self.tenant_u)
        url = detail(REQUESTS_URL, theirs)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.patch(url, {"subject": "x"}, format="json").status_code, 404)
        self.assertEqual(self.client.delete(url).status_code, 404)

    def test_edit_while_open(self):
        req = make_request(self.a1, self.tenant_t)
        response = self.client.patch(
            detail(REQUESTS_URL, req), {"subject": "Broken faucet", "priority": "low"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        req.refresh_from_db()
        self.assertEqual(req.subject, "Broken faucet")

    def test_cannot_change_status(self):
        req = make_request(self.a1, self.tenant_t)
        response = self.client.patch(detail(REQUESTS_URL, req), {"status": "resolved"}, format="json")
        self.assertEqual(response.status_code, 403)
        req.refresh_from_db()
        self.assertEqual(req.status, "open")

    def test_cannot_edit_or_delete_when_not_open(self):
        req = make_request(self.a1, self.tenant_t, status="in_progress")
        url = detail(REQUESTS_URL, req)
        self.assertEqual(self.client.patch(url, {"subject": "x"}, format="json").status_code, 403)
        self.assertEqual(self.client.delete(url).status_code, 403)
        self.assertTrue(MaintenanceRequest.objects.filter(pk=req.pk).exists())

    def test_delete_while_open(self):
        req = make_request(self.a1, self.tenant_t)
        self.assertEqual(self.client.delete(detail(REQUESTS_URL, req)).status_code, 204)
        self.assertFalse(MaintenanceRequest.objects.filter(pk=req.pk).exists())

    def test_put_returns_405(self):
        req = make_request(self.a1, self.tenant_t)
        response = self.client.put(detail(REQUESTS_URL, req), {"subject": "x", "description": "y"}, format="json")
        self.assertEqual(response.status_code, 405)


class RequestLandlordTests(BaseSetup):
    def setUp(self):
        super().setUp()
        self.req = make_request(self.a1, self.tenant_t)
        self.other_req = make_request(self.b1, self.tenant_u)
        self.client.force_authenticate(self.landlord_a)

    def test_create_returns_403_not_500(self):
        response = self.client.post(REQUESTS_URL, {"subject": "x", "description": "y"}, format="json")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(MaintenanceRequest.objects.count(), 2)

    def test_list_shows_only_requests_on_own_properties(self):
        response = self.client.get(REQUESTS_URL)
        self.assertEqual([r["id"] for r in response.data], [self.req.pk])

    def test_change_status(self):
        url = detail(REQUESTS_URL, self.req)
        response = self.client.patch(url, {"status": "in_progress"}, format="json")
        self.assertEqual(response.status_code, 200)
        response = self.client.patch(url, {"status": "resolved"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.req.refresh_from_db()
        self.assertEqual(self.req.status, "resolved")
        self.assertIsNotNone(self.req.resolved_time)

    def test_cannot_change_other_fields(self):
        url = detail(REQUESTS_URL, self.req)
        self.assertEqual(self.client.patch(url, {"subject": "x"}, format="json").status_code, 403)
        both = {"status": "in_progress", "subject": "x"}
        self.assertEqual(self.client.patch(url, both, format="json").status_code, 403)
        self.req.refresh_from_db()
        self.assertEqual(self.req.subject, "Leaky faucet")
        self.assertEqual(self.req.status, "open")

    def test_invalid_status_returns_400(self):
        response = self.client.patch(detail(REQUESTS_URL, self.req), {"status": "done"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_delete_returns_403(self):
        self.assertEqual(self.client.delete(detail(REQUESTS_URL, self.req)).status_code, 403)
        self.assertTrue(MaintenanceRequest.objects.filter(pk=self.req.pk).exists())

    def test_other_landlords_request_returns_404(self):
        url = detail(REQUESTS_URL, self.other_req)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.patch(url, {"status": "resolved"}, format="json").status_code, 404)


class RequestFilterTests(BaseSetup):
    # Landlord A has two properties: A1 (an open and a resolved request) and A2 (one open request).
    def setUp(self):
        super().setUp()
        self.a2 = make_property(self.landlord_a, address="3 Maple St")
        self.open_a1 = make_request(self.a1, self.tenant_t, status="open")
        self.resolved_a1 = make_request(self.a1, self.tenant_t, status="resolved")
        self.open_a2 = make_request(self.a2, self.tenant_t, status="open")
        self.other_req = make_request(self.b1, self.tenant_u, status="open")

    def ids(self, response):
        return sorted(r["id"] for r in response.data)

    def test_landlord_filters_by_status(self):
        self.client.force_authenticate(self.landlord_a)
        response = self.client.get(REQUESTS_URL, {"status": "open"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.ids(response), sorted([self.open_a1.pk, self.open_a2.pk]))

    def test_landlord_filters_by_property(self):
        self.client.force_authenticate(self.landlord_a)
        response = self.client.get(REQUESTS_URL, {"property": self.a1.pk})
        self.assertEqual(self.ids(response), sorted([self.open_a1.pk, self.resolved_a1.pk]))

    def test_landlord_filters_by_property_and_status(self):
        self.client.force_authenticate(self.landlord_a)
        response = self.client.get(REQUESTS_URL, {"property": self.a1.pk, "status": "resolved"})
        self.assertEqual(self.ids(response), [self.resolved_a1.pk])

    def test_other_landlords_property_id_returns_empty_list(self):
        self.client.force_authenticate(self.landlord_a)
        response = self.client.get(REQUESTS_URL, {"property": self.b1.pk})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

    def test_non_numeric_property_returns_empty_list(self):
        self.client.force_authenticate(self.landlord_a)
        response = self.client.get(REQUESTS_URL, {"property": "abc"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

    def test_tenant_filters_by_status_within_own_requests(self):
        self.client.force_authenticate(self.tenant_t)
        response = self.client.get(REQUESTS_URL, {"status": "resolved"})
        self.assertEqual(self.ids(response), [self.resolved_a1.pk])

    def test_tenant_cannot_use_property_filter_to_see_others(self):
        self.client.force_authenticate(self.tenant_t)
        response = self.client.get(REQUESTS_URL, {"property": self.b1.pk})
        self.assertNotIn(self.other_req.pk, self.ids(response))
        # The filter is ignored for tenants, so they still get all of their own requests.
        self.assertEqual(
            self.ids(response),
            sorted([self.open_a1.pk, self.resolved_a1.pk, self.open_a2.pk]),
        )

    def test_odd_property_values_return_empty_list_not_500(self):
        self.client.force_authenticate(self.landlord_a)
        # "\u00b2" is a superscript two: str.isdigit() says yes, but it is not a real number.
        for value in ["\u00b2", "99999999999999999999", "-1", "1.5"]:
            response = self.client.get(REQUESTS_URL, {"property": value})
            self.assertEqual(response.status_code, 200, value)
            self.assertEqual(response.data, [], value)

    def test_filter_does_not_affect_detail_url(self):
        self.client.force_authenticate(self.landlord_a)
        url = detail(REQUESTS_URL, self.resolved_a1)
        self.assertEqual(self.client.get(url, {"status": "open"}).status_code, 200)


class CensusServiceTests(MockedAPIsMixin, SimpleTestCase):
    def test_match_returns_five_digit_county_code(self):
        self.assertEqual(geocode_county("1 Oak St", "Chicago", "IL", "60601"), "17031")

    def test_sends_the_address_and_a_timeout(self):
        geocode_county("1 Oak St", "Chicago", "IL", "60601")
        call = self.census_calls[0]
        self.assertEqual(call.kwargs["params"]["street"], "1 Oak St")
        self.assertEqual(call.kwargs["params"]["zip"], "60601")
        self.assertEqual(call.kwargs["timeout"], services.TIMEOUT_SECONDS)

    def test_no_match_returns_none(self):
        self.census_result = CENSUS_NO_MATCH
        self.assertIsNone(geocode_county("1 Nowhere", "Faketown", "IL", "00000"))

    def test_timeout_raises_external_api_error(self):
        self.census_result = requests.Timeout()
        with self.assertRaises(ExternalAPIError):
            geocode_county("1 Oak St", "Chicago", "IL", "60601")

    def test_unexpected_shape_raises_external_api_error(self):
        self.census_result = {"something": "else"}
        with self.assertRaises(ExternalAPIError):
            geocode_county("1 Oak St", "Chicago", "IL", "60601")
        self.census_result = {"result": {"addressMatches": [{"geographies": {}}]}}
        with self.assertRaises(ExternalAPIError):
            geocode_county("1 Oak St", "Chicago", "IL", "60601")


class HudServiceTests(MockedAPIsMixin, SimpleTestCase):
    def test_uses_the_entry_for_the_zip_code(self):
        rent, area = get_fair_market_rent("17031", "60602", 2)
        self.assertEqual((rent, area), (Decimal("1600"), "60602"))

    def test_unknown_zip_falls_back_to_msa_level(self):
        rent, area = get_fair_market_rent("17031", "99999", 2)
        self.assertEqual((rent, area), (Decimal("1500"), "MSA level"))

    def test_single_object_basicdata_is_handled(self):
        self.hud_result = {"data": {"basicdata": hud_entry(None, 1234)}}
        rent, area = get_fair_market_rent("17031", "60601", 2)
        self.assertEqual((rent, area), (Decimal("1234"), "MSA level"))

    def test_bedroom_mapping(self):
        self.assertEqual(get_fair_market_rent("17031", "60601", 0)[0], Decimal("1000"))
        self.assertEqual(get_fair_market_rent("17031", "60601", 1)[0], Decimal("1200"))
        self.assertEqual(get_fair_market_rent("17031", "60601", 3)[0], Decimal("1900"))
        # 4 or more bedrooms use Four-Bedroom.
        self.assertEqual(get_fair_market_rent("17031", "60601", 4)[0], Decimal("2100"))
        self.assertEqual(get_fair_market_rent("17031", "60601", 6)[0], Decimal("2100"))

    def test_sends_county_plus_99999_token_header_and_timeout(self):
        get_fair_market_rent("17031", "60601", 2)
        call = self.hud_calls[0]
        self.assertEqual(call.args[0], HUD_URL_START + "1703199999")
        self.assertEqual(call.kwargs["headers"], {"Authorization": f"Bearer {TEST_TOKEN}"})
        self.assertEqual(call.kwargs["timeout"], services.TIMEOUT_SECONDS)

    def test_second_lookup_in_same_county_comes_from_cache(self):
        get_fair_market_rent("17031", "60601", 2)
        get_fair_market_rent("17031", "60602", 3)  # different zip and bedrooms, same county
        self.assertEqual(len(self.hud_calls), 1)
        get_fair_market_rent("17032", "60601", 2)  # a different county is a new HUD call
        self.assertEqual(len(self.hud_calls), 2)

    def test_failure_is_not_cached(self):
        self.hud_result = requests.ConnectionError()
        with self.assertRaises(ExternalAPIError):
            get_fair_market_rent("17031", "60601", 2)
        self.hud_result = hud_payload()  # HUD comes back
        rent, _ = get_fair_market_rent("17031", "60601", 2)
        self.assertEqual(rent, Decimal("1550"))
        self.assertEqual(len(self.hud_calls), 2)

    def test_bad_answers_raise_external_api_error(self):
        for bad in [{"nope": 1}, {"data": {"basicdata": []}}, {"data": {"basicdata": "x"}}]:
            cache.clear()
            self.hud_result = bad
            with self.assertRaises(ExternalAPIError, msg=str(bad)):
                get_fair_market_rent("17031", "60601", 2)

    def test_non_dict_entry_is_rejected_and_not_cached(self):
        self.hud_result = {"data": {"basicdata": [hud_entry("60601", 1550), "oops", 5]}}
        with self.assertRaises(ExternalAPIError):
            get_fair_market_rent("17031", "60601", 2)
        self.hud_result = hud_payload()
        self.assertEqual(get_fair_market_rent("17031", "60601", 2)[0], Decimal("1550"))

    def test_nan_and_infinity_are_rejected(self):
        for bad in [float("nan"), float("inf"), "NaN", None, "abc"]:
            cache.clear()
            self.hud_result = {"data": {"basicdata": [hud_entry("60601", bad)]}}
            with self.assertRaises(ExternalAPIError, msg=str(bad)):
                get_fair_market_rent("17031", "60601", 2)

    def test_single_entry_for_another_zip_is_reported_as_msa_level(self):
        self.hud_result = {"data": {"basicdata": [hud_entry("60699", 1700)]}}
        rent, area = get_fair_market_rent("17031", "60601", 2)
        self.assertEqual((rent, area), (Decimal("1700"), "MSA level"))

    def test_redis_down_acts_like_a_cache_miss(self):
        with patch("properties.services.cache.get", side_effect=RedisConnectionError()), \
                patch("properties.services.cache.set", side_effect=RedisConnectionError()):
            rent, area = get_fair_market_rent("17031", "60601", 2)
        self.assertEqual((rent, area), (Decimal("1550"), "60601"))

    def test_token_variable_is_marked_sensitive(self):
        # Django hides "headers" from debug pages and error reports.
        self.assertEqual(services._fetch_hud_entries.sensitive_variables, ("headers",))

    def test_missing_token_makes_no_request(self):
        with override_settings(HUD_API_TOKEN=""):
            with self.assertRaises(ExternalAPIError):
                get_fair_market_rent("17031", "60601", 2)
        self.assertEqual(self.hud_calls, [])

    def test_error_message_never_contains_the_token(self):
        self.hud_result = requests.Timeout(f"Bearer {TEST_TOKEN}")  # even if a library leaked it
        with self.assertRaises(ExternalAPIError) as caught:
            get_fair_market_rent("17031", "60601", 2)
        self.assertNotIn(TEST_TOKEN, str(caught.exception))


class PropertyGeocodingTests(BaseSetup):
    def setUp(self):
        super().setUp()
        self.client.force_authenticate(self.landlord_a)

    def test_create_saves_county_code(self):
        response = self.client.post(PROPERTIES_URL, PROPERTY_DATA, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["county_code"], "17031")
        self.assertEqual(Property.objects.get(pk=response.data["id"]).county_code, "17031")

    def test_create_still_works_when_census_is_down(self):
        self.census_result = requests.Timeout()
        response = self.client.post(PROPERTIES_URL, PROPERTY_DATA, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertIsNone(response.data["county_code"])

    def test_create_with_no_census_match_leaves_county_empty(self):
        self.census_result = CENSUS_NO_MATCH
        response = self.client.post(PROPERTIES_URL, PROPERTY_DATA, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertIsNone(response.data["county_code"])

    def test_browser_cannot_set_county_code(self):
        data = {**PROPERTY_DATA, "county_code": "99999"}
        response = self.client.post(PROPERTIES_URL, data, format="json")
        self.assertEqual(response.data["county_code"], "17031")

    def test_update_without_address_change_does_not_call_census(self):
        url = detail(PROPERTIES_URL, self.a1)
        self.client.patch(url, {"monthly_rent": "1500.00"}, format="json")
        # Sending the same address back is not a change either.
        self.client.patch(url, {"address": self.a1.address}, format="json")
        self.assertEqual(self.census_calls, [])

    def test_update_with_address_change_updates_county_code(self):
        self.census_result = census_payload("48201")
        response = self.client.patch(detail(PROPERTIES_URL, self.a1), {"city": "Houston"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["county_code"], "48201")
        # Only city was sent, so the other address parts came from the saved property.
        params = self.census_calls[0].kwargs["params"]
        self.assertEqual((params["street"], params["city"], params["zip"]), ("1 Oak St", "Houston", "60601"))

    def test_update_with_address_change_and_census_down_clears_stale_county(self):
        self.a1.county_code = "17031"
        self.a1.save()
        self.census_result = requests.ConnectionError()
        response = self.client.patch(detail(PROPERTIES_URL, self.a1), {"address": "5 New St"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data["county_code"])


class FairMarketRentTests(BaseSetup):
    def setUp(self):
        super().setUp()
        self.url = f"{PROPERTIES_URL}{self.a1.pk}/fair-market-rent/"
        self.a1.county_code = "17031"
        self.a1.save()
        self.client.force_authenticate(self.landlord_a)

    def test_landlord_gets_rent_fmr_and_difference(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {
            "monthly_rent": "1400.00", "fair_market_rent": "1550.00", "difference": "-150.00",
            "fmr_area": "60601", "num_bedrooms": 2, "county_code": "17031", "message": None,
        })

    def test_unknown_zip_reports_msa_level(self):
        self.a1.zip_code = "99999"
        self.a1.save()
        response = self.client.get(self.url)
        self.assertEqual(response.data["fair_market_rent"], "1500.00")
        self.assertEqual(response.data["fmr_area"], "MSA level")

    def test_second_request_uses_the_cache(self):
        self.client.get(self.url)
        self.client.get(self.url)
        self.assertEqual(len(self.hud_calls), 1)

    def test_missing_county_is_looked_up_and_saved(self):
        self.a1.county_code = None
        self.a1.save()
        response = self.client.get(self.url)
        self.assertEqual(response.data["county_code"], "17031")
        self.a1.refresh_from_db()
        self.assertEqual(self.a1.county_code, "17031")

    def test_hud_down_returns_200_with_message_not_500(self):
        self.hud_result = requests.Timeout()
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data["fair_market_rent"])
        self.assertIsNone(response.data["difference"])
        self.assertTrue(response.data["message"])
        self.assertEqual(response.data["monthly_rent"], "1400.00")

    def test_census_down_and_no_county_returns_200_with_message(self):
        self.a1.county_code = None
        self.a1.save()
        for census in [requests.ConnectionError(), CENSUS_NO_MATCH]:
            self.census_result = census
            response = self.client.get(self.url)
            self.assertEqual(response.status_code, 200)
            self.assertIsNone(response.data["fair_market_rent"])
            self.assertTrue(response.data["message"])
        self.assertEqual(self.hud_calls, [])

    def test_response_never_contains_the_token(self):
        for hud in [hud_payload(), requests.Timeout()]:
            cache.clear()
            self.hud_result = hud
            self.assertNotIn(TEST_TOKEN, self.client.get(self.url).content.decode())

    def test_redis_down_still_returns_200_with_the_rent(self):
        with patch("properties.services.cache.get", side_effect=RedisConnectionError()), \
                patch("properties.services.cache.set", side_effect=RedisConnectionError()):
            response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["fair_market_rent"], "1550.00")

    def test_odd_hud_numbers_return_200_with_message_not_500(self):
        for bad in [float("nan"), float("inf")]:
            cache.clear()
            self.hud_result = {"data": {"basicdata": [hud_entry("60601", bad)]}}
            response = self.client.get(self.url)
            self.assertEqual(response.status_code, 200)
            self.assertIsNone(response.data["difference"])
            self.assertTrue(response.data["message"])

    def test_nonexistent_property_returns_404(self):
        self.assertEqual(self.client.get(f"{PROPERTIES_URL}999999/fair-market-rent/").status_code, 404)

    def test_tenant_gets_403(self):
        self.client.force_authenticate(self.tenant_t)  # even for their own property
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.assertEqual(self.hud_calls, [])

    def test_other_landlords_property_returns_404(self):
        response = self.client.get(f"{PROPERTIES_URL}{self.b1.pk}/fair-market-rent/")
        self.assertEqual(response.status_code, 404)

    def test_logged_out_gets_401(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(self.url).status_code, 401)
