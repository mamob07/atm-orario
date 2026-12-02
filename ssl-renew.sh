#!/bin/bash
set -e

# ATM Orario Milano - SSL Renewal Script
# Run via cron: 0 3 * * * /path/to/ssl-renew.sh >> /var/log/ssl-renew.log 2>&1

DOMAIN="atm-orario.matteomobilio.eu.org"
EMAIL="admin@matteomobilio.eu.org"
WEBROOT="/var/www/certbot"
NGINX_CONTAINER="atm-nginx"

echo "🔐 Checking SSL certificate for $DOMAIN..."

# Check if cert expires within 30 days
if ! openssl x509 -checkend 2592000 -noout -in "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" 2>/dev/null; then
    echo "📅 Certificate expires soon, renewing..."

    # Renew with certbot
    certbot certonly --webroot -w "$WEBROOT" -d "$DOMAIN" --email "$EMAIL" --agree-tos --non-interactive --quiet

    if [ $? -eq 0 ]; then
        echo "✅ Certificate renewed"

        # Reload nginx
        docker exec "$NGINX_CONTAINER" nginx -s reload
        echo "🔄 Nginx reloaded"
    else
        echo "❌ Certificate renewal failed!"
        exit 1
    fi
else
    echo "✅ Certificate is valid for more than 30 days"
fi