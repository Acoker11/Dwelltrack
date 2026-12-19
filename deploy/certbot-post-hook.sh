#!/bin/sh
# Certbot post-hook: runs right AFTER certbot's renewal attempt (even if it failed),
# so the site comes back up either way.
#
# Starts the nginx container that certbot-pre-hook.sh stopped. Nginx reads the
# certificate files when it starts, so it picks up the renewed certificate.
#
# Install on the EC2 server (not run from this repo):
#   sudo cp deploy/certbot-post-hook.sh /etc/letsencrypt/renewal-hooks/post/
#   sudo chmod +x /etc/letsencrypt/renewal-hooks/post/certbot-post-hook.sh
# certbot runs every script in that folder automatically after each renewal.
# Test with:  sudo certbot renew --dry-run

# Stop at the first command that fails.
set -e

# Folder on the server where docker-compose.prod.yml lives. Change this to your path.
APP_DIR=/home/ubuntu/Dwelltrack

docker compose -f "$APP_DIR/docker-compose.prod.yml" start nginx
