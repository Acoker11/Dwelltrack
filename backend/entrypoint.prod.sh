#!/bin/sh
# Production start script for the backend container (used by docker-compose.prod.yml only).
# Dev keeps using `runserver` from docker-compose.yml.

# Stop at the first command that fails, so the app never starts on a broken database.
set -e

# Create or update the database tables. --noinput: never stop to ask a question.
python manage.py migrate --noinput

# Copy the admin's CSS/JS into STATIC_ROOT (/app/staticfiles), a volume Nginx also reads.
python manage.py collectstatic --noinput

# Start Gunicorn, the production WSGI server, in place of this shell.
# exec: Gunicorn becomes the main process, so it gets Docker's stop signal and shuts down cleanly.
# --bind 0.0.0.0:8000: listen on every interface inside the container (Nginx reaches it as backend:8000).
# --workers 3: three processes handle requests in parallel (fits a small 1 GB EC2 instance).
# --access-logfile -: print one line per request to the container log (docker compose logs backend).
exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3 --access-logfile -
