#!/bin/sh
# Certbot pre-hook: runs right BEFORE certbot tries to renew the certificate.
#
# certbot renews with --standalone: it starts its own tiny web server on port 80 so
# Let's Encrypt can check we own the domain. Port 80 is normally used by our nginx
# container, so we stop nginx first. certbot-post-hook.sh starts it again afterwards.
#
# Install on the EC2 server (not run from this repo):
#   sudo cp deploy/certbot-pre-hook.sh /etc/letsencrypt/renewal-hooks/pre/
#   sudo chmod +x /etc/letsencrypt/renewal-hooks/pre/certbot-pre-hook.sh
# certbot runs every script in that folder automatically before each renewal.
# Test with:  sudo certbot renew --dry-run

# Stop at the first command that fails.
set -e

# Folder on the server where docker-compose.prod.yml lives. Change this to your path.
APP_DIR=/home/ubuntu/Dwelltrack

docker compose -f "$APP_DIR/docker-compose.prod.yml" stop nginx
