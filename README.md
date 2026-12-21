# DwellTrack

A web app that connects a landlord and their tenants for maintenance requests.

**Live:** https://dwelltrack.duckdns.org
(Test data only. Served over HTTPS with a Let's Encrypt certificate.)

---

## Features

### Landlord
- Register and log in.
- Add a property (address, bedrooms, monthly rent, rent due day). Each property gets its own generated **property code**.
- See all their properties, or an "Add your first property" prompt on a new account.
- Edit or delete a property. Deleting a property also deletes its requests.
- Copy the property code from the property page to give to a tenant.
- Compare the property's rent with **HUD's fair market rent** for its area and bedroom count.
- See every maintenance request for each property and change its status: **Open → In progress → Resolved**.

### Tenant
- Register with the property code from their landlord. A wrong code is rejected.
- See their rent amount and due day.
- Submit a maintenance request with a subject, description and priority (Low, Medium or Urgent). It starts as Open.
- See only their own requests and each request's status.
- Edit or delete a request while it is still Open.

### Both roles
- Log in and log out. The app refreshes the 30-minute access token automatically.
- Update their name, email or password through the API (`PATCH /api/auth/me/`). There is no page for this in the React app yet (see [Known limitations](#known-limitations-and-future-work)).

### Not in Version 1
Left out on purpose (from the scope list in `CLAUDE.md`):
- Units (each property is one rentable unit)
- Photo or video uploads
- Leases, rent payments, expense tracking
- Contractors, maintenance schedules
- Email notifications
- Paid APIs and AI features

---

## Tech stack

| Layer | Technology | Version pinned in repo |
| --- | --- | --- |
| Backend | Python | 3.12 (`backend/Dockerfile`) |
| | Django | 6.1.4 |
| | Django REST Framework | 3.18.3 |
| | djangorestframework-simplejwt (JWT auth, token blacklist) | 5.5.1 |
| | Psycopg 3 (`psycopg[binary]`) | 3.3.10 |
| | requests (external API calls) | 2.34.2 |
| | redis (Python client) | 8.2.0 |
| | django-cors-headers | 4.9.0 |
| | Gunicorn (production WSGI server) | 27.0.1 |
| Frontend | Node (build only) | 22 (`frontend/Dockerfile*`) |
| | React, React Router | ranges in `package.json`; exact versions in `package-lock.json` |
| | Vite, Tailwind CSS, axios | ranges in `package.json`; exact versions in `package-lock.json` |
| Data | PostgreSQL | 16 (image tag) |
| | Redis (cache and rate-limit counters) | 7 (image tag) |
| Infra | Docker Compose (dev and production files) | — |
| | Nginx (reverse proxy, React files, HTTPS) | `nginx:stable-alpine` image |
| | AWS EC2, DuckDNS, Let's Encrypt (certbot) | — |
| Testing / CI | Django test runner (backend) | — |
| | Cypress (end-to-end) | range in `package.json` |
| | oxlint (frontend lint) | range in `package.json` |
| | GitHub Actions (`.github/workflows/ci.yml`) | — |

---

## Architecture

```mermaid
flowchart LR
    B["Browser"]

    subgraph EC2["AWS EC2: docker-compose.prod.yml"]
        N80["nginx :80<br/>301 redirect to HTTPS"]
        N443["nginx :443<br/>TLS 1.2 / 1.3"]
        STATIC["React build<br/>(static files)"]
        APP["Gunicorn + Django<br/>REST Framework"]
        DB[("PostgreSQL")]
        REDIS[("Redis")]
    end

    CENSUS["US Census Geocoder"]
    HUD["HUD Fair Market Rents API"]

    B -->|"http://"| N80
    B -->|"https://"| N443
    N443 -->|"/ (React pages)"| STATIC
    N443 -->|"/api/ and /admin/"| APP
    APP --> DB
    APP -->|"HUD cache, rate limits"| REDIS
    APP -->|"requests"| CENSUS
    APP -->|"requests"| HUD
```

How a request flows in production:

1. The browser connects to Nginx. A plain `http://` request on port 80 only gets a 301 redirect to `https://`.
2. On port 443, Nginx handles the TLS encryption with the Let's Encrypt certificate.
3. A page URL such as `/landlord` gets the React build's `index.html`, and React Router shows the right page.
4. React calls the API with axios at relative `/api/...` URLs and sends the JWT access token in the `Authorization` header.
5. Nginx forwards `/api/` and `/admin/` requests to Gunicorn at `backend:8000` over the private Docker network. It adds `Host`, `X-Forwarded-For` and `X-Forwarded-Proto`.
6. Django checks the token, the user's role and the rate limit. The view's queryset limits the data to that user's own rows. The serializer validates the input, and the model reads or writes PostgreSQL.
7. For the fair market rent, Django calls the Census Geocoder (to get the county code) and HUD with `requests`. HUD results are cached in Redis for 7 days.

### External APIs

| API | What it does in DwellTrack | Called from | Cached |
| --- | --- | --- | --- |
| US Census Geocoder | Turns a property's address into its county code when the property is created or its address changes | Django (`requests`) | No; the result is saved on the property |
| HUD Fair Market Rents | Gives the fair market rent for the county, zip code and bedroom count, shown next to the landlord's rent | Django (`requests`), with the token kept on the server | Yes; Redis, one entry per county, 7 days |

Both calls have a 5-second timeout. If either API (or Redis) is down, the property still saves and the property page still loads, with a message where the fair market rent would be.

---

## API overview

All endpoints are under `/api/`, use JSON, and need a logged-in user except register, log in and token refresh. Full details, including the status codes and role rules: **[docs/api.md](docs/api.md)**.

| Group | Endpoints | Who | Details |
| --- | --- | --- | --- |
| Auth | `/api/auth/register/`, `login/`, `token/refresh/`, `logout/`, `me/` | Anyone (register, login, refresh); logged in (logout, me) | [Authentication](docs/api.md#authentication) |
| Properties | `/api/properties/`, `/api/properties/{id}/` | Landlord: full CRUD on their own. Tenant: read their one property | [Properties](docs/api.md#properties) |
| Fair market rent | `/api/properties/{id}/fair-market-rent/` | Landlord only | [Properties](docs/api.md#properties) |
| Maintenance requests | `/api/maintenance-requests/`, `/api/maintenance-requests/{id}/` | Tenant: create, edit and delete while Open. Landlord: read, change status | [Maintenance requests](docs/api.md#maintenance-requests) |
| Rate limits | Every endpoint | — | [Rate limits](docs/api.md#rate-limits) |

Other users' data returns **404**. An action the user's role can't do returns **403**.

---

## Security and production design

- **JWT authentication** (SimpleJWT): the access token lasts 30 minutes and the refresh token 1 day. Logging out **blacklists** the refresh token so it can't be used again.
- **Role-based permissions:** DRF permission classes enforce the role rules on the server. For example, only landlords can change properties, only tenants can create requests, and landlords can change only a request's `status`.
- **Route guard in the browser:** a `ProtectedRoute` component sends logged-out visitors to the login page and sends each role back to its own pages. This is only for the user's convenience. The server permissions above are the real protection.
- **Scoped querysets:** every view filters to the logged-in user's own data, so another user's property or request returns 404.
- **Rate limiting:**
  - 20 requests per minute per IP, shared by register, login and token refresh.
  - 1000 requests per day per logged-in user for everything else.
  - Counters live in Redis. If Redis is down, requests are let through instead of failing.
  - In production, `NUM_PROXIES=1` makes the limit use the real client IP that Nginx forwards.
- **Settings come from environment variables:** the secret key, `DEBUG`, database, Redis, allowed hosts, CORS and CSRF origins, the HUD token and the HTTPS settings. `DEBUG` is off unless set to `True`.
- **Secrets stay in git-ignored files:** `.env` (dev) and `.env.prod` (production). The repo has only `.env.example` and `.env.prod.example`, with placeholders. The HUD token is sent only from Django and never reaches the browser.
- **Allowed hosts fail closed:** `DJANGO_ALLOWED_HOSTS` defaults to an empty list. With `DEBUG` off, Django rejects any host not listed.
- **Only Nginx publishes ports** in production (80 and 443). Gunicorn, PostgreSQL and Redis are reachable only inside the Docker network.
- **HTTPS:**
  - Port 80 redirects to 443, and only TLS 1.2 and 1.3 are allowed.
  - With `HTTPS_ENABLED=True`, Django marks the session and CSRF cookies Secure and trusts Nginx's `X-Forwarded-Proto` header.
  - Django sends the HSTS header with a duration set by `SECURE_HSTS_SECONDS`, starting small at 300 seconds.
  - Nginx hides its version number (`server_tokens off`).

---

## Run locally (development)

You need Docker with Docker Compose.

```bash
git clone <repo-url>
cd Dwelltrack

# 1. Create your env file from the template, then fill in every value.
cp .env.example .env

# 2. Build and start PostgreSQL, Redis, Django (runserver) and React (Vite dev server).
docker compose up --build

# 3. In a second terminal, create the database tables.
docker compose exec backend python manage.py migrate

# Optional: an admin account for /admin/
docker compose exec backend python manage.py createsuperuser
```

- **React app:** http://localhost:5173
- **API:** http://localhost:8000/api/
- **Django admin:** http://localhost:8000/admin/

Notes on `.env` (the variable names are in [`.env.example`](.env.example); never commit real values):
- Inside Docker the hosts are service names: `POSTGRES_HOST=db`, `REDIS_URL=redis://redis:6379/0`.
- `HUD_API_TOKEN` is a HUD USER API token. Without it, the app still runs, but the fair market rent card shows that the data is unavailable.

---

## Run tests

**Backend** (accounts, rate limiting, properties and maintenance requests), with the dev stack running:

```bash
docker compose exec backend python manage.py test
```

**End-to-end (Cypress)**: five tests in three files: a landlord flow, a tenant flow, and role guards (logged-out visitors go to login, and each role is sent back to its own pages). They run on your machine against the dev stack at `localhost:5173` and `localhost:8000`:

```bash
docker compose up -d
cd frontend
npm install
npm run cy:run     # headless
npm run cy:open    # interactive
```

**CI** (GitHub Actions, on every push and pull request to `main`):
- **Backend:** `manage.py check`, a check for missing migrations, and the backend tests, against PostgreSQL 16 and Redis 7 service containers.
- **Frontend:** `npm run lint` and `npm run build`.

---

## Deploying (production)

Production uses [`docker-compose.prod.yml`](docker-compose.prod.yml) and an `.env.prod` file made from [`.env.prod.example`](.env.prod.example). In production:
- Gunicorn runs Django. On start, `backend/entrypoint.prod.sh` runs `migrate` and `collectstatic`.
- Nginx serves the React build made by `frontend/Dockerfile.prod` and handles HTTPS.

What I did on AWS:

1. Launched an **Ubuntu EC2** instance. Its security group allows inbound ports 80 and 443.
2. Allocated an **Elastic IP** and attached it to the instance, so the address doesn't change on a restart.
3. Added a **swap file**, because the instance has little memory.
4. Installed **Docker Engine and the Docker Compose plugin**.
5. Pointed **`dwelltrack.duckdns.org`** at the Elastic IP in DuckDNS.
6. Cloned the repo and created `.env.prod` from `.env.prod.example` with real values. For example:
   ```bash
   cp .env.prod.example .env.prod
   # DJANGO_SECRET_KEY=<new-secret-key>
   # DJANGO_ALLOWED_HOSTS=dwelltrack.duckdns.org
   # CSRF_TRUSTED_ORIGINS=https://dwelltrack.duckdns.org
   # POSTGRES_PASSWORD=<long-random-password>
   # HUD_API_TOKEN=<your-hud-token>
   # HTTPS_ENABLED=True
   # SECURE_HSTS_SECONDS=300
   ```
7. Got the certificate with **certbot in standalone mode** on the host, while port 80 was free:
   ```bash
   sudo certbot certonly --standalone -d dwelltrack.duckdns.org
   ```
8. Started the stack:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```
9. Set up **automatic renewal**. Standalone renewal needs port 80, so the hooks in [`deploy/`](deploy/) stop the Nginx container before renewal and start it again afterwards:
   ```bash
   sudo cp deploy/certbot-pre-hook.sh  /etc/letsencrypt/renewal-hooks/pre/
   sudo cp deploy/certbot-post-hook.sh /etc/letsencrypt/renewal-hooks/post/
   sudo certbot renew --dry-run
   ```
   (Set `APP_DIR` in both scripts to the folder that holds the repo on the server.)

---

## Known limitations and future work

- **No account settings page:** the API supports updating name, email and password (`PATCH /api/auth/me/`), but the React app has no page for it yet.
- **JWTs in `localStorage`:** the tokens are readable by any JavaScript on the page. An XSS bug could steal them, and httpOnly cookies would be safer.
- **Tenants join with a manually shared code:** the landlord gives the property code to the tenant outside the app (no invite email).
- **No database backups:** the PostgreSQL data lives in one Docker volume on one EC2 instance.
- **No monitoring or alerting:** only the container logs (`docker compose logs`).
- **Manual deploys:** CI tests and builds, but nothing deploys automatically. Updates are pulled and rebuilt on the server by hand.
- **Cypress isn't in CI:** the end-to-end tests run only locally, and the frontend has no unit tests.
- **The fair market rent depends on outside services:** if Census or HUD is down, or an address can't be geocoded, the card shows a message instead of a number.
- **Short HSTS duration for now:** `SECURE_HSTS_SECONDS` starts at 300 and can be raised once HTTPS has been stable for a while.

---

## Author

Akanni Coker, Code Platoon.
