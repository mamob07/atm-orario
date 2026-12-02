#!/bin/bash
set -e

# ATM Orario Milano - Deployment Script
# Usage: ./deploy.sh [production|staging]

ENVIRONMENT=${1:-production}
COMPOSE_FILE="docker-compose.yml"
ENV_FILE=".env.${ENVIRONMENT}"

echo "🚀 Deploying ATM Orario Milano (${ENVIRONMENT})..."

# Check if env file exists
if [ ! -f "$ENV_FILE" ]; then
    echo "❌ Environment file $ENV_FILE not found!"
    echo "   Copy .env.example to $ENV_FILE and fill in the values"
    exit 1
fi

# Load environment variables
set -a
source "$ENV_FILE"
set +a

# Validate required variables
required_vars=("JWT_SECRET" "JWT_REFRESH_SECRET")
for var in "${required_vars[@]}"; do
    if [ -z "${!var}" ]; then
        echo "❌ Required variable $var is not set in $ENV_FILE"
        exit 1
    fi
done

# Build and deploy
echo "📦 Building images..."
docker-compose -f "$COMPOSE_FILE" build --parallel

echo "🔄 Starting services..."
docker-compose -f "$COMPOSE_FILE" up -d --remove-orphans

# Wait for services to be healthy
echo "⏳ Waiting for services to be healthy..."
sleep 10

# Check health (only backend and frontend now, nginx is external)
for service in backend frontend; do
    echo "Checking $service..."
    for i in {1..30}; do
        if docker-compose -f "$COMPOSE_FILE" ps "$service" | grep -q "healthy\|Up"; then
            echo "✅ $service is running"
            break
        fi
        if [ $i -eq 30 ]; then
            echo "❌ $service failed to become healthy"
            docker-compose -f "$COMPOSE_FILE" logs "$service"
            exit 1
        fi
        sleep 2
    done
done

# Run database migrations
echo "🗄️ Running database migrations..."
docker-compose -f "$COMPOSE_FILE" exec -T backend npx tsx src/db/migrate.ts

echo "✅ Deployment complete!"
echo "   Frontend: https://atm-orario.matteomobilio.eu.org"
echo "   API: https://atm-orario.matteomobilio.eu.org/api"
echo "   Health: https://atm-orario.matteomobilio.eu.org/health"
echo ""
echo "⚠️  Ricorda di configurare l'nginx del VPS con il file nginx.vps.conf"