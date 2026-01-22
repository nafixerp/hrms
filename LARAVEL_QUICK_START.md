# HRMS Laravel + PHPMyAdmin - Quick Start Guide

This guide will help you quickly set up and run the HRMS system using Laravel, PHP, MySQL, and PHPMyAdmin.

## What You'll Get

After following this guide, you'll have:
- ✅ Full HRMS system running on Laravel 10
- ✅ PHPMyAdmin for easy database management
- ✅ MySQL database with all tables pre-configured
- ✅ Biometric authentication system
- ✅ All services running in Docker containers

## Prerequisites

### Required Software
- **Docker Desktop** (includes Docker Compose)
  - Download: https://www.docker.com/products/docker-desktop
  - Minimum: Docker 20.10+ and Docker Compose 2.0+
- **4GB RAM** minimum
- **10GB free disk space**

### Optional (for local development without Docker)
- PHP 8.1+
- Composer
- MySQL 8.0+

## Option 1: Quick Setup with Docker (Recommended)

### Step 1: Navigate to Laravel Directory
```bash
cd hrms/laravel
```

### Step 2: Run the Setup Script
```bash
# Make the script executable
chmod +x setup.sh

# Run the setup
./setup.sh
```

The script will automatically:
1. Create `.env` file
2. Generate encryption keys
3. Start Docker containers
4. Install dependencies
5. Set up the application

**That's it!** The system is now running.

### Step 3: Access the Services

| Service | URL | Credentials |
|---------|-----|-------------|
| **Laravel API** | http://localhost:8000 | N/A |
| **PHPMyAdmin** | http://localhost:8080 | Server: `mysql`<br>User: `root`<br>Pass: `secret` |
| **MySQL** | localhost:3306 | User: `root`<br>Pass: `secret` |

## Option 2: Manual Setup with Docker

### Step 1: Prepare Environment
```bash
cd hrms/laravel

# Copy environment file
cp .env.example .env
```

### Step 2: Configure .env File
Edit `.env` and update:
```env
DB_DATABASE=hrms_db
DB_USERNAME=root
DB_PASSWORD=secret

# Generate a 64-character hex string for this
BIOMETRIC_ENCRYPTION_KEY=
```

Generate biometric key:
```bash
php -r "echo bin2hex(random_bytes(32)) . PHP_EOL;"
```

### Step 3: Start Docker Containers
```bash
docker-compose up -d
```

### Step 4: Install Dependencies
```bash
# Install Composer packages
docker-compose exec app composer install

# Generate Laravel app key
docker-compose exec app php artisan key:generate

# Create storage link
docker-compose exec app php artisan storage:link

# Set permissions
docker-compose exec app chown -R www-data:www-data storage bootstrap/cache
docker-compose exec app chmod -R 775 storage bootstrap/cache
```

### Step 5: Verify Setup
Open http://localhost:8000 in your browser - you should see Laravel is running!

## Using PHPMyAdmin

### Accessing PHPMyAdmin
1. Open browser: http://localhost:8080
2. Login:
   - **Server**: mysql
   - **Username**: root
   - **Password**: secret (or your configured password)

### Common Tasks

#### View Database Tables
1. Click on **hrms_db** in left sidebar
2. See all tables (users, staff, attendance, biometric_enrollments, etc.)

#### Browse Data
1. Click on any table name
2. Click "Browse" tab to see data
3. Use filters and search

#### Execute SQL Queries
1. Click on **hrms_db**
2. Click "SQL" tab
3. Enter your query
4. Click "Go"

Example query:
```sql
SELECT * FROM users LIMIT 10;
```

#### Export Database
1. Click on **hrms_db**
2. Click "Export" tab
3. Choose "Quick" export method
4. Select "SQL" format
5. Click "Go"

#### Import SQL File
1. Click on **hrms_db**
2. Click "Import" tab
3. Click "Choose File"
4. Select your SQL file
5. Click "Go"

## Testing the API

### Register a User
```bash
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "email": "admin@hrms.local",
    "password": "password123",
    "role": "admin"
  }'
```

### Login
```bash
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "password123"
  }'
```

Save the token from the response!

### Create Staff Member
```bash
curl -X POST http://localhost:8000/api/staff \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -H "Content-Type: application/json" \
  -d '{
    "employee_code": "EMP001",
    "first_name": "John",
    "last_name": "Doe",
    "email": "john@hrms.local",
    "department_id": 1,
    "branch_id": 1,
    "designation": "Manager",
    "joining_date": "2026-01-01"
  }'
```

## Docker Management Commands

### View Running Containers
```bash
docker-compose ps
```

### View Logs
```bash
# All services
docker-compose logs

# Specific service
docker-compose logs app
docker-compose logs mysql
docker-compose logs phpmyadmin

# Follow logs (real-time)
docker-compose logs -f app
```

### Access Container Shell
```bash
# PHP/Laravel container
docker-compose exec app bash

# MySQL container
docker-compose exec mysql bash

# Connect to MySQL directly
docker-compose exec mysql mysql -u root -p
```

### Restart Services
```bash
# Restart all
docker-compose restart

# Restart specific service
docker-compose restart app
docker-compose restart mysql
```

### Stop Services
```bash
# Stop all containers
docker-compose down

# Stop and remove volumes (deletes database!)
docker-compose down -v
```

### Start Services
```bash
# Start all containers
docker-compose up -d

# Start and rebuild
docker-compose up -d --build
```

## Troubleshooting

### Port Already in Use

**Error**: Port 8000 or 8080 already in use

**Solution**: Change ports in `docker-compose.yml`
```yaml
# For Laravel (change 8000 to 8001)
nginx:
  ports:
    - "8001:80"

# For PHPMyAdmin (change 8080 to 8081)
phpmyadmin:
  ports:
    - "8081:80"
```

### Cannot Access PHPMyAdmin

**Solution**:
```bash
# Check if container is running
docker-compose ps

# Check logs
docker-compose logs phpmyadmin

# Restart PHPMyAdmin
docker-compose restart phpmyadmin
```

### Database Connection Failed

**Solution**:
```bash
# Check MySQL container
docker-compose ps mysql

# Check MySQL logs
docker-compose logs mysql

# Verify credentials in .env match docker-compose.yml
# Restart MySQL
docker-compose restart mysql
```

### Permission Denied Errors

**Solution**:
```bash
docker-compose exec app chown -R www-data:www-data storage bootstrap/cache
docker-compose exec app chmod -R 775 storage bootstrap/cache
```

### Composer Install Fails

**Solution**:
```bash
# Clear composer cache
docker-compose exec app composer clear-cache

# Try again
docker-compose exec app composer install -vvv
```

## Database Schema

The system automatically creates these tables:

**Core Tables**:
- `users` - User accounts
- `staff` - Employee information
- `branches` - Company branches
- `departments` - Departments
- `salary_packages` - Salary structures
- `attendance` - Daily attendance
- `payroll` - Monthly payroll
- `leave_types` - Leave type definitions
- `leave_applications` - Leave requests
- `leave_balance` - Leave balance tracking

**Biometric Tables**:
- `biometric_devices` - Biometric hardware
- `biometric_enrollments` - User biometric templates
- `biometric_auth_logs` - Authentication attempts
- `biometric_access_control` - User permissions
- `biometric_security_settings` - Security config
- `biometric_failed_attempts` - Lockout tracking

**Incentive Tables**:
- `incentive_schemes` - Incentive configurations
- `sales_transactions` - Sales records
- `incentive_calculations` - Calculated incentives
- `product_categories` - Product types

## Next Steps

1. **Explore PHPMyAdmin**: Browse the database structure
2. **Test APIs**: Use the curl commands above or Postman
3. **Read Full Documentation**: Check `laravel/README.md`
4. **Configure Biometric**: See `BIOMETRIC_SETUP_GUIDE.md`
5. **Customize**: Modify `.env` settings as needed

## Useful Resources

- Laravel Documentation: https://laravel.com/docs/10.x
- PHPMyAdmin Documentation: https://docs.phpmyadmin.net/
- Docker Documentation: https://docs.docker.com/
- HRMS API Documentation: `../API_DOCUMENTATION.md`
- Biometric Setup: `../BIOMETRIC_SETUP_GUIDE.md`

## Getting Help

If you encounter issues:
1. Check `storage/logs/laravel.log` in the container
2. View Docker logs: `docker-compose logs -f`
3. Check PHPMyAdmin for database issues
4. Review this guide's troubleshooting section

## Production Notes

⚠️ **Important for Production**:
- Change all default passwords
- Set `APP_DEBUG=false`
- Disable PHPMyAdmin or restrict access
- Use HTTPS/SSL
- Enable firewall
- Set up regular backups
- Use strong encryption keys

---

**You're all set!** The HRMS system is now running with Laravel, MySQL, and PHPMyAdmin. Happy coding! 🚀
