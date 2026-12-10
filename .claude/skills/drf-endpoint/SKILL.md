---
name: drf-endpoint
description: Use when adding or changing a DwellTrack API resource (Property or MaintenanceRequest) after its model exists. Builds the serializer, ViewSet, permissions, URLs and tests the DwellTrack way, matching docs/api.md.
---

# Adding a DwellTrack API endpoint

Follow these steps in order. Stop after step 1 and wait for the user's OK.

## 1. Plan (wait for approval)

- Read `docs/api.md` for this resource's endpoints, role rules and status codes.
- Read `docs/schema.md` and the existing `models.py`. Never change the model; the user writes models.
- Explain in plain language which files you will create or change and what each does.

## 2. Serializer (`<app>/serializers.py`)

- Use `ModelSerializer` with an explicit `fields` list. Never use `"__all__"`.
- Fields the server sets are read-only, never accepted from the browser:
  - Property: `owner`, `property_code`, `county_code`
  - MaintenanceRequest: `property`, `submitted_by`, `submit_time`, `resolved_time`
- Put field rules in `validate_<field>()` methods with clear error messages (they return 400).

## 3. ViewSet (`<app>/views.py`)

- Use `ModelViewSet` with `permission_classes = [IsAuthenticated]`.
- `get_queryset()` is the ownership rule and must branch on `request.user.role`:
  - Landlord: only rows for properties they own.
  - Tenant: only their own property, or only requests they submitted.
  - Another user's row therefore returns 404.
- `perform_create()` sets server-owned fields from `request.user` (owner, submitted_by, property).
- Role rules from `docs/api.md` (for example, only landlords create properties, only landlords change `status`, tenants edit or delete only while `status` is `open`) go in a small custom permission class in `<app>/permissions.py`, returning 403.

## 4. URLs (`<app>/urls.py`)

- Register with a `DefaultRouter` using plural, hyphenated names: `properties`, `maintenance-requests`.
- Include under `/api/` in the project `urls.py`.

## 5. Tests (`<app>/tests.py`)

For every endpoint, test at least:
- Logged out → 401
- Owner or allowed role succeeds with the right code (200, 201, 204)
- Another user's object → 404
- Wrong role → 403
- Invalid data → 400

Run them with `docker compose exec backend python manage.py test`.

## 6. Wrap up

- List every file changed.
- Check each endpoint against `docs/api.md` and say if anything differs.
- Hand off to the `explain-and-quiz` skill.
