#!/bin/bash

# HRMS Laravel Setup Script
# This script automates the setup of the HRMS Laravel application

set -e

echo "========================================="
echo "HRMS Laravel Setup"
echo "========================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}Error: Docker is not installed.${NC}"
    echo "Please install Docker first: https://docs.docker.com/get-docker/"
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}Error: Docker Compose is not installed.${NC}"
    echo "Please install Docker Compose first: https://docs.docker.com/compose/install/"
    exit 1
fi

echo -e "${GREEN}✓ Docker and Docker Compose are installed${NC}"
echo ""

# Copy .env.example to .env if it doesn't exist
if [ ! -f .env ]; then
    echo "Creating .env file..."
    cp .env.example .env
    echo -e "${GREEN}✓ .env file created${NC}"
else
    echo -e "${YELLOW}! .env file already exists, skipping...${NC}"
fi
echo ""

# Generate biometric encryption key
echo "Generating biometric encryption key..."
BIOMETRIC_KEY=$(php -r "echo bin2hex(random_bytes(32));")
if grep -q "^BIOMETRIC_ENCRYPTION_KEY=$" .env; then
    sed -i "s|^BIOMETRIC_ENCRYPTION_KEY=.*|BIOMETRIC_ENCRYPTION_KEY=${BIOMETRIC_KEY}|" .env
    echo -e "${GREEN}✓ Biometric encryption key generated${NC}"
else
    echo -e "${YELLOW}! Biometric key already set${NC}"
fi
echo ""

# Start Docker containers
echo "Starting Docker containers..."
docker-compose up -d
echo -e "${GREEN}✓ Docker containers started${NC}"
echo ""

# Wait for MySQL to be ready
echo "Waiting for MySQL to be ready..."
sleep 10
echo -e "${GREEN}✓ MySQL is ready${NC}"
echo ""

# Install Composer dependencies
echo "Installing Composer dependencies..."
docker-compose exec -T app composer install --no-interaction
echo -e "${GREEN}✓ Composer dependencies installed${NC}"
echo ""

# Generate Laravel application key
echo "Generating Laravel application key..."
docker-compose exec -T app php artisan key:generate --no-interaction
echo -e "${GREEN}✓ Application key generated${NC}"
echo ""

# Create storage link
echo "Creating storage link..."
docker-compose exec -T app php artisan storage:link --no-interaction
echo -e "${GREEN}✓ Storage link created${NC}"
echo ""

# Set permissions
echo "Setting permissions..."
docker-compose exec -T app chown -R www-data:www-data storage bootstrap/cache
docker-compose exec -T app chmod -R 775 storage bootstrap/cache
echo -e "${GREEN}✓ Permissions set${NC}"
echo ""

# Clear caches
echo "Clearing caches..."
docker-compose exec -T app php artisan config:clear
docker-compose exec -T app php artisan cache:clear
docker-compose exec -T app php artisan route:clear
docker-compose exec -T app php artisan view:clear
echo -e "${GREEN}✓ Caches cleared${NC}"
echo ""

echo "========================================="
echo -e "${GREEN}Setup Complete!${NC}"
echo "========================================="
echo ""
echo "Services are now running:"
echo ""
echo -e "  ${GREEN}Laravel Application:${NC} http://localhost:8000"
echo -e "  ${GREEN}PHPMyAdmin:${NC}         http://localhost:8080"
echo -e "  ${GREEN}MySQL:${NC}              localhost:3306"
echo ""
echo "PHPMyAdmin Credentials:"
echo -e "  ${YELLOW}Server:${NC}   mysql"
echo -e "  ${YELLOW}Username:${NC} root"
echo -e "  ${YELLOW}Password:${NC} secret (or check your .env file)"
echo ""
echo "Useful commands:"
echo "  - View logs:          docker-compose logs -f app"
echo "  - Access container:   docker-compose exec app bash"
echo "  - Stop services:      docker-compose down"
echo "  - Restart services:   docker-compose restart"
echo ""
echo -e "${GREEN}Happy coding!${NC}"
