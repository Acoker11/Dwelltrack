# DwellTrack

A simple web app that connects a landlord and their tenants for maintenance requests.

- **Landlord:** adds properties, gets a unique property code for each one, sees every request and changes its status.
- **Tenant:** registers with the property code, submits requests, sees their own requests and their status, and sees their rent and due date.

This is a course project. I am a beginner, and I must be able to explain every line of this code in a technical interview.

## Source of truth

Read these before planning any work. Do not contradict them without asking me first.

- `docs/requirements.md`: the instructor's requirements and grading
- `docs/schema.md`: the database schema (models, fields, relationships, deletes)
- `docs/api.md`: every endpoint, method, role rule and status code
- `docs/user-stories.md`: what each user can do, with "done when" checks
- `docs/wireframes.png`: the 8 screens

## Tech stack

- **Backend:** Django, Django REST Framework, Psycopg3, `requests`
- **Database and cache:** PostgreSQL, Redis
- **Frontend:** React, Vite, Tailwind CSS, axios
- **Servers:** Gunicorn (Django), Nginx (reverse proxy, React build, HTTPS)
- **Everything runs in Docker Compose.** Deployed on AWS EC2 with HTTPS.

## Project structure

- `backend/`: Django project with two apps
  - `accounts`: the custom User model (email login, `role`, `property` link)
  - `properties`: Property and MaintenanceRequest
- `frontend/`: Vite + React app
- `nginx/`: Nginx config
- `docs/`: planning documents

## Version 1 scope

Build only what is in `docs/user-stories.md`. External APIs: US Census Geocoder and HUD Fair Market Rents, both called from Django with `requests`. HUD results are cached in Redis.

## Do not build (Version 1)

- Units (each property is one rentable unit)
- Photo or video uploads, Cloudinary
- Leases, rent payments, expense tracking
- Contractors, maintenance schedules
- Email notifications
- Google APIs or any paid API
- AI features

If something seems to need one of these, stop and ask me.

## Rules

- **Never read, print or edit `.env`.** Secrets live only there. Use `.env.example` for variable names.
- **Never hard-code secrets** in code, `.mcp.json` or settings. Read them from environment variables.
- **I write the models myself.** Do not create or change `models.py` unless I ask. Do not change the schema without asking.
- **Set `AUTH_USER_MODEL = "accounts.User"` before the first migration.**
- **REST conventions:** plural-noun URLs, correct methods, status codes as listed in `docs/api.md`. Another user's data returns 404.
- **Ownership and roles are enforced in the API** (querysets and permissions), never trusted from the browser.
- **Never commit or push.** I review and commit myself.

## How to work with me (learning mode)

1. **Plan first.** Before writing code, explain what you will do and why, in plain language. Wait for my OK.
2. **Small steps.** One model, one endpoint, one page, or one setup step at a time.
3. **Explain as you go.** After each step, summarize what changed and how it fits the request flow (React → axios → Nginx → Gunicorn → Django → serializer → model → PostgreSQL).
4. **Quiz me.** After each feature, ask me two interview-style questions about it and check my answers.
5. **Debugging:** when something breaks, ask me what I think is wrong before you fix it.
6. **Keep it simple.** Prefer the plainest working solution a beginner can explain.
