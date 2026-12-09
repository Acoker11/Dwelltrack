# Project Requirements (from the instructor)

## Overview

Design, build, and deploy a full-stack web application of your own choosing. The application must be containerized with Docker Compose, deployed to AWS, and served over HTTP/S. Configure Claude Code for the project with your own custom skills, agents, and MCP servers, and commit that configuration to the repository.

A thoughtful, well-built app that meets the requirements is better than an ambitious one that doesn't.

## Tech stack (every technology is required; adding more is allowed)

### Infrastructure

| Technology | Purpose |
| --- | --- |
| Docker Compose | Orchestrates all services (frontend, backend, database, cache, web server) |
| PostgreSQL | Primary relational database |
| Redis | Caching layer (e.g., caching external API responses) |
| Nginx | Reverse proxy and static file server for the React build; terminates HTTPS |
| Gunicorn | WSGI server running the Django application |

### Front-end

| Technology | Purpose |
| --- | --- |
| React | UI library |
| Vite | Build tool and dev server |
| Tailwind CSS and/or Bootstrap | Styling |
| axios | HTTP requests to the Django API |

### Back-end

| Technology | Purpose |
| --- | --- |
| Django | Web framework |
| Django REST Framework | Building the RESTful API |
| Psycopg3 | PostgreSQL adapter for Django |
| requests | Server-side calls to external APIs |

## Technical capabilities

### 1. Two CRUD resources

The API must expose at least two resources with full Create, Read, Update, and Delete. The User model does not count.

- Each resource is backed by a Django model stored in PostgreSQL.
- Each CRUD operation must be usable from the React front-end, not only through the API.
- Resources should be related to users and/or each other where it makes sense.

### 2. User authentication

Users must be able to:

- Register a new account
- Log in
- Log out
- Update their account information

Protected routes and endpoints must require authentication, and users should only be able to modify their own data.

### 3. Two external APIs

- At least one must be called server-side from Django using `requests`. API keys must stay on the server and never be exposed to the browser or git history.
- The second may be called from the server or the client.
- Use Redis to cache API responses where appropriate.

### 4. RESTful API design

- Resource-based, plural-noun URLs (e.g., `/api/recipes/`, `/api/recipes/<id>/`)
- Correct HTTP methods (GET, POST, PUT/PATCH, DELETE)
- Appropriate status codes (200, 201, 204, 400, 401, 403, 404, etc.)
- Consistent JSON request and response structures
- Logical organization of apps, views, serializers, and URLs

## Claude Code configuration (required for submission)

| Requirement | Location in repo | Minimum |
| --- | --- | --- |
| Custom skill(s) | `.claude/skills/<skill-name>/SKILL.md` | 1 |
| Custom agent(s) | `.claude/agents/<agent-name>.md` | 1 |
| MCP server configuration | `.mcp.json` (project root) | 1 server |
| Permissions configuration | `.claude/settings.json` | 1 permission |

- Skills and agents must be specific to this project. Generic copy-pasted examples will not count.
- Never commit secrets. Reference API keys and tokens through environment variables, not hard-coded values in `.mcp.json`.

## Deployment

- Deployed on AWS (e.g., an EC2 instance running Docker Compose).
- Served over HTTPS with a valid certificate (e.g., a domain with a Let's Encrypt certificate via Certbot).
- All secrets (Django `SECRET_KEY`, database credentials, API keys) stored in environment variables or a `.env` file excluded from version control.
- Django `DEBUG = False` in production.

## Suggested repository structure

```
project-root/
├── .claude/
│   ├── agents/
│   │   └── <agent-name>.md
│   └── skills/
│       └── <skill-name>/
│           └── SKILL.md
├── .mcp.json
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── <django project and apps>
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   └── <vite + react app>
├── nginx/
│   └── default.conf
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

## Grading

| Category | Criteria | Points |
| --- | --- | --- |
| CRUD Resources | Two non-User resources with full CRUD, usable from the front-end | 4 |
| External APIs | Two external APIs integrated, at least one server-side | 4 |
| Authentication | Register, log in, log out, and update account all work | 4 |
| UI Design | Dynamic, user-friendly, and visually coherent interface (instructor's judgment) | 2 |
| RESTful API Design | Follows the REST conventions above | 4 |
| AWS Deployment | Application is live and functional on AWS | 6 |
| HTTPS | Application is served securely over HTTPS | 0 |
| **Total** | | **24** |

The Tech Stack and Claude Code Configuration sections are required for submission. Projects missing them may not be graded.

## Submission

Submit in the Student Portal:

1. GitHub repository link (public, or shared with the instructor)
2. Live HTTPS URL of the deployed application
3. `README.md` in the repo that includes:
    - Project description and purpose
    - List of external APIs used and what each does in the app
    - Instructions to run the project locally with `docker compose up`
    - An `.env.example` listing every required environment variable (with no real values)
