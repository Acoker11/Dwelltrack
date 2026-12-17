# DwellTrack API Endpoints (Version 1)

All endpoints start with `/api/`, use plural-noun URLs, and send and receive JSON.
Every endpoint except register, log in and token refresh requires a logged-in user.
Field names match `docs/schema.md`.

## Rules for every endpoint

- **Ownership:** users only see and change their own data. Another user's data returns **404**, as if it doesn't exist.
- **Roles:** some actions are landlord-only or tenant-only. Trying one with the wrong role returns **403**.
- **Status codes:**

| Code | Meaning | When |
| --- | --- | --- |
| 200 | OK | A successful read or update |
| 201 | Created | Something new was created |
| 204 | No Content | Something was deleted, or you logged out |
| 400 | Bad Request | The data failed validation |
| 401 | Unauthorized | Not logged in, or a wrong email or password |
| 403 | Forbidden | Logged in, but your role can't do this |
| 404 | Not Found | Doesn't exist, or belongs to someone else |
| 429 | Too Many Requests | You sent too many requests; see [Rate limits](#rate-limits). **Any endpoint can return 429**, so it isn't repeated in every table below, except for the three public auth endpoints |

## Rate limits

Each client may only send so many requests in a time window. Over the limit, the API returns **429** with a `Retry-After` header (seconds to wait) and this body:

```json
{ "detail": "Request was throttled. Expected available in 37 seconds." }
```

| Limit | Applies to | Counted per |
| --- | --- | --- |
| **20 per minute** | `/api/auth/register/`, `/api/auth/login/`, `/api/auth/token/refresh/` (one limit shared by all three) | Client IP address |
| **1000 per day** | Every other endpoint | Logged-in user |

- Every request counts, whether it succeeds or fails (a wrong password counts as an attempt).
- The window slides: it always looks back one minute (or one day) from now. It doesn't reset on the clock.
- The two limits are separate. Using up the auth limit doesn't block the rest of the API, and using up the daily limit doesn't block logging in.
- Requests with no valid login get **401** and are not counted against the daily limit.
- Counters live in Redis. If Redis is down, requests are allowed through (no limiting) instead of failing.
- The limits can be changed with the `THROTTLE_AUTH_RATE` and `THROTTLE_USER_RATE` environment variables (for example `200/min`).

## Authentication

| Endpoint | Method | Who | What it does | Codes |
| --- | --- | --- | --- | --- |
| `/api/auth/register/` | POST | Anyone | Creates an account. Tenants must include a valid `property_code` | 201, 400, 429 |
| `/api/auth/login/` | POST | Anyone | Logs in with email and password; returns `access` and `refresh` tokens | 200, 400, 401, 429 |
| `/api/auth/token/refresh/` | POST | Anyone | Trades a valid `refresh` token for a new `access` token | 200, 400, 401, 429 |
| `/api/auth/logout/` | POST | Logged in | Logs out by blacklisting the `refresh` token | 204, 400 |
| `/api/auth/me/` | GET | Logged in | Returns your own account | 200 |
| `/api/auth/me/` | PATCH | Logged in | Updates your name, email or password | 200, 400 |

Register request:

```json
{
  "first_name": "Maria",
  "last_name": "Santos",
  "email": "maria@example.com",
  "password": "...",
  "confirm_password": "...",
  "role": "tenant",
  "property_code": "OAK-4821"
}
```

`property_code` is required when `role` is `tenant` and ignored for landlords. A wrong code, or passwords that don't match, return **400**.

Emails are stored in lowercase, so `Maria@Example.com` and `maria@example.com` are the same account.

Tokens:

- Send the `access` token on every request: `Authorization: Bearer <access token>`.
- The `access` token lasts **30 minutes**. The `refresh` token lasts **1 day**.
- When the `access` token expires, send the `refresh` token to `/api/auth/token/refresh/` (body: `{"refresh": "..."}`) to get a new one. A bad, expired or already logged-out `refresh` token returns **401**.

Login and logout details:

- **Login:** a missing email or password returns **400**. A wrong email or password returns **401**.
- **Logout:** the body is `{"refresh": "..."}`. The `refresh` token is blacklisted and can't be used again. A missing, invalid, expired, already-used or someone else's `refresh` token returns **400**.

`PATCH /api/auth/me/` can't change `role` or `property`. To change the password, send `current_password`, `password` and `confirm_password`. A missing or wrong `current_password`, or a mismatch, returns **400**. Changing only your name or email doesn't need `current_password`.

## Properties

| Endpoint | Method | Landlord | Tenant | Codes |
| --- | --- | --- | --- | --- |
| `/api/properties/` | GET | Lists their own properties | Returns their one property | 200 |
| `/api/properties/` | POST | Creates a property; `property_code` is generated automatically | Not allowed | 201, 400, 403 |
| `/api/properties/{id}/` | GET | One of their properties | Their own property only | 200, 404 |
| `/api/properties/{id}/` | PUT, PATCH | Updates their property | Not allowed | 200, 400, 403, 404 |
| `/api/properties/{id}/` | DELETE | Deletes their property and its requests | Not allowed | 204, 403, 404 |
| `/api/properties/{id}/fair-market-rent/` | GET | Rent compared with the HUD fair market rent for the property's county, zip code and bedrooms; HUD results are cached in Redis | Not allowed | 200, 403, 404 |

When a property is created, or its `address`, `city`, `state` or `zip_code` changes, Django calls the **Census Geocoder** to fill in `county_code`. `county_code` is read-only; the browser can't set it. Editing anything else (like the rent) doesn't call Census.

If Census is down or can't find the address, the property is **still saved** with `county_code` empty (`null`). If an address change can't be geocoded, the old `county_code` is cleared too, because it would be wrong. The fair-market-rent endpoint tries Census again when `county_code` is empty.

`state` must be a 2-letter US state code (the 50 states plus DC). Lowercase is accepted and stored in uppercase (`il` becomes `IL`). Anything else, such as `Illinois` or `XX`, returns **400** with the error under `state`.

Fair market rent response:

```json
{
  "monthly_rent": "1400.00",
  "fair_market_rent": "1550.00",
  "difference": "-150.00",
  "fmr_area": "60601",
  "num_bedrooms": 2,
  "county_code": "17031",
  "message": null
}
```

- `difference` is `monthly_rent` minus `fair_market_rent`. A negative number means the rent is below the fair market rent.
- `fmr_area` says which HUD figure was used: the property's own zip code, or `"MSA level"` for any area-wide figure (HUD has no figure for that zip code, or sent only one figure for the whole area). It is never a zip code other than the property's.
- Bedrooms: 0 is Efficiency, 1 to 3 are One- to Three-Bedroom, and 4 or more use Four-Bedroom.
- A tenant gets **403**. Another landlord's property gets **404**.

If HUD or Census is down, can't find the address, or sends a reply we can't read, the response is still **200** (never a 500). `fair_market_rent`, `difference` and `fmr_area` are `null`, and `message` explains why in plain words, for example `"HUD fair market rent data is unavailable."`. `monthly_rent` is still returned, so the page still loads.

## Maintenance requests

| Endpoint | Method | Landlord | Tenant | Codes |
| --- | --- | --- | --- | --- |
| `/api/maintenance-requests/` | GET | Requests for their properties; filter with `?property=` and `?status=` | Their own requests; filter with `?status=` | 200 |
| `/api/maintenance-requests/` | POST | Not allowed | Creates a request for their property; starts as `open` | 201, 400, 403 |
| `/api/maintenance-requests/{id}/` | GET | A request for one of their properties | One of their own requests | 200, 404 |
| `/api/maintenance-requests/{id}/` | PATCH | Changes `status` only | Changes `subject`, `description` or `priority` only, and only while `open` | 200, 400, 403, 404 |
| `/api/maintenance-requests/{id}/` | DELETE | Not allowed | Deletes their own request, only while `open` | 204, 403, 404 |

Status moves **open → in_progress → resolved**. When it becomes `resolved`, `resolved_time` is set automatically.

Role rules for maintenance requests:

- Sending a field your role can't change returns **403**. For example, a tenant sending `status`, or a landlord sending `subject`.
- A tenant editing or deleting a request that isn't `open` gets **403**.
- A tenant who isn't linked to a property (because it was deleted) gets **400** on POST.
- `PUT` isn't supported; use `PATCH` (**405**).

Create request:

```json
{
  "subject": "Leaky faucet",
  "description": "Kitchen faucet drips constantly.",
  "priority": "urgent"
}
```

The tenant doesn't send `property`, `submitted_by` or `status`. Django fills in `property` and `submitted_by` from the logged-in tenant and always starts `status` as `open`. If they're sent anyway, they're ignored.

## External APIs (called only from Django)

| API | Used for | Cached in Redis |
| --- | --- | --- |
| US Census Geocoder | Turns a property's address into its county code | No; stored once on the property |
| HUD Fair Market Rents | Fair market rent by county, zip code and bedroom count | Yes; it changes once a year |

- Both calls have a **5-second timeout**.
- If Redis is down, the cache is skipped (treated as a miss) and the request still works; it just calls HUD every time.
- **HUD cache:** one entry per county, key `hud_fmr:{county_code}`, kept for **7 days**. It holds every zip code and bedroom count for that county, so one HUD call serves all properties there. Failed calls are never cached.
- The HUD API token lives in `.env` as `HUD_API_TOKEN`. It is sent to HUD from Django only, never sent to the browser, and never logged or included in error messages.
