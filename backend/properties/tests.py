from rest_framework.test import APITestCase

from accounts.models import User
from .models import MaintenanceRequest, Property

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


class BaseSetup(APITestCase):
    # Landlord A owns A1 (tenant T lives there); landlord B owns B1 (tenant U lives there).
    def setUp(self):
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
