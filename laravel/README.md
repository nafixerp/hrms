# HRMS - Laravel Application

Enterprise-grade Human Resource Management System built with Laravel 10, featuring biometric authentication, automated payroll, advanced incentive calculations, and PHPMyAdmin integration.

## Features

### Core Modules
- User Management with JWT Authentication
- Staff & Employee Lifecycle Management
- Multi-Branch & Department Organization
- Salary Package Management
- Attendance Tracking with Biometric Integration
- Automated Payroll Processing
- Leave Management System
- Advanced Incentive Calculation Engine
- Sales Transaction Tracking
- Social Media Management
- Comprehensive Reporting & Analytics

### Biometric Authentication
- Multi-modal support (Fingerprint, Face, Iris, Palm Vein)
- AES-256 encrypted template storage
- Automated attendance via biometric devices
- Role-based access control
- Audit trail and compliance logging

## Tech Stack

- **Framework**: Laravel 10
- **PHP**: 8.1+
- **Database**: MySQL 8.0
- **Authentication**: Laravel Sanctum + JWT
- **Cache**: Redis
- **Web Server**: Nginx
- **Database Admin**: PHPMyAdmin
- **Container**: Docker & Docker Compose

## Quick Start with Docker

### Prerequisites

- Docker Engine 20.10+
- Docker Compose 2.0+
- 4GB RAM minimum
- 10GB disk space

### Installation

1. **Clone the repository**
   ```bash
   cd laravel
   ```

2. **Copy environment file**
   ```bash
   cp .env.example .env
   ```

3. **Generate encryption keys**
   ```bash
   # Generate Laravel app key (will be done automatically)
   # Generate JWT secret
   # Generate biometric encryption key (32 bytes)
   php -r "echo bin2hex(random_bytes(32)) . PHP_EOL;"
   ```

4. **Update .env file**
   Edit `.env` and set:
   ```env
   DB_DATABASE=hrms_db
   DB_USERNAME=root
   DB_PASSWORD=secret

   BIOMETRIC_ENCRYPTION_KEY=your-64-char-hex-string-from-above
   ```

5. **Start Docker containers**
   ```bash
   docker-compose up -d
   ```

   This will start:
   - **Laravel App**: http://localhost:8000
   - **PHPMyAdmin**: http://localhost:8080
   - **MySQL**: localhost:3306
   - **Redis**: localhost:6379

6. **Install dependencies**
   ```bash
   docker-compose exec app composer install
   ```

7. **Generate application key**
   ```bash
   docker-compose exec app php artisan key:generate
   ```

8. **Run migrations**
   ```bash
   # Database schema is automatically loaded from docker-entrypoint-initdb.d
   # But you can also run Laravel migrations if needed
   docker-compose exec app php artisan migrate
   ```

9. **Create storage link**
   ```bash
   docker-compose exec app php artisan storage:link
   ```

10. **Set permissions**
    ```bash
    docker-compose exec app chown -R www-data:www-data storage bootstrap/cache
    docker-compose exec app chmod -R 775 storage bootstrap/cache
    ```

## Accessing Services

### Laravel Application
- **URL**: http://localhost:8000
- **API Base**: http://localhost:8000/api

### PHPMyAdmin
- **URL**: http://localhost:8080
- **Server**: mysql
- **Username**: root
- **Password**: secret (or what you set in .env)

### MySQL Database
- **Host**: localhost
- **Port**: 3306
- **Database**: hrms_db
- **Username**: root
- **Password**: secret

## Manual Installation (Without Docker)

### Prerequisites
- PHP 8.1+
- Composer
- MySQL 8.0+
- Redis (optional)
- Nginx or Apache

### Steps

1. **Install dependencies**
   ```bash
   composer install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   php artisan key:generate
   ```

3. **Create database**
   ```bash
   mysql -u root -p -e "CREATE DATABASE hrms_db;"
   ```

4. **Import schema**
   ```bash
   mysql -u root -p hrms_db < ../database/schema.sql
   mysql -u root -p hrms_db < ../database/biometric_migration.sql
   ```

5. **Configure web server**
   Point document root to `public/` directory

6. **Set permissions**
   ```bash
   chmod -R 775 storage bootstrap/cache
   ```

7. **Run development server**
   ```bash
   php artisan serve
   ```

## API Documentation

### Authentication

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "staff"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "john_doe",
  "password": "password123"
}
```

#### Biometric Authentication
```http
POST /api/biometric/authenticate
Content-Type: application/json

{
  "template_data": {...},
  "biometric_type": "fingerprint",
  "device_id": 1,
  "auth_type": "login"
}
```

### Staff Management

#### Get All Staff
```http
GET /api/staff?page=1&per_page=20
Authorization: Bearer {token}
```

#### Create Staff
```http
POST /api/staff
Authorization: Bearer {token}
Content-Type: application/json

{
  "employee_code": "EMP001",
  "first_name": "John",
  "last_name": "Doe",
  "email": "john@example.com",
  "department_id": 1,
  "branch_id": 1,
  "joining_date": "2026-01-01"
}
```

### Attendance

#### Mark Attendance
```http
POST /api/attendance
Authorization: Bearer {token}
Content-Type: application/json

{
  "staff_id": 1,
  "attendance_date": "2026-01-22",
  "check_in": "09:00:00",
  "check_out": "18:00:00",
  "verified_by_biometric": true,
  "biometric_device_id": 1
}
```

### Incentives

#### Calculate Monthly Incentives
```http
POST /api/incentives/calculate
Authorization: Bearer {token}
Content-Type: application/json

{
  "month": 1,
  "year": 2026
}
```

For complete API documentation, see [API_DOCUMENTATION.md](../API_DOCUMENTATION.md)

## Artisan Commands

### Database
```bash
# Run migrations
php artisan migrate

# Rollback migrations
php artisan migrate:rollback

# Seed database
php artisan db:seed

# Fresh migration with seeding
php artisan migrate:fresh --seed
```

### Cache
```bash
# Clear all caches
php artisan cache:clear
php artisan config:clear
php artisan route:clear
php artisan view:clear

# Optimize application
php artisan optimize
```

### Queue (if using)
```bash
# Run queue worker
php artisan queue:work

# Run scheduled tasks
php artisan schedule:run
```

### Custom Commands

```bash
# Calculate monthly incentives
php artisan hrms:calculate-incentives {month} {year}

# Generate monthly payroll
php artisan hrms:generate-payroll {month} {year}

# Sync biometric devices
php artisan hrms:sync-biometric-devices
```

## Project Structure

```
laravel/
├── app/
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── Auth/
│   │   │   ├── Biometric/
│   │   │   ├── Staff/
│   │   │   ├── Attendance/
│   │   │   ├── Payroll/
│   │   │   ├── Incentive/
│   │   │   └── Leave/
│   │   └── Middleware/
│   ├── Models/
│   │   ├── User.php
│   │   ├── Staff.php
│   │   ├── BiometricEnrollment.php
│   │   ├── Attendance.php
│   │   ├── Payroll.php
│   │   └── ...
│   └── Services/
│       ├── BiometricService.php
│       ├── IncentiveCalculationService.php
│       └── PayrollService.php
├── config/
│   ├── database.php
│   ├── biometric.php
│   ├── auth.php
│   └── ...
├── database/
│   ├── migrations/
│   ├── seeders/
│   └── factories/
├── docker/
│   ├── nginx/
│   ├── php/
│   └── mysql/
├── routes/
│   ├── api.php
│   └── web.php
├── storage/
├── docker-compose.yml
├── Dockerfile
└── composer.json
```

## Docker Commands

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f app

# Access PHP container
docker-compose exec app bash

# Access MySQL
docker-compose exec mysql mysql -u root -p

# Restart services
docker-compose restart

# Rebuild containers
docker-compose up -d --build

# Remove volumes (careful - deletes data)
docker-compose down -v
```

## PHPMyAdmin Usage

1. **Access**: Navigate to http://localhost:8080
2. **Login**: Use credentials from .env (root/secret by default)
3. **Select Database**: Click on `hrms_db` from left sidebar
4. **Operations**:
   - Browse tables and data
   - Execute SQL queries
   - Export/Import data
   - Manage users and permissions
   - View database statistics

### Importing Data via PHPMyAdmin
1. Click on `hrms_db` database
2. Click "Import" tab
3. Choose file (schema.sql or biometric_migration.sql)
4. Click "Go"

### Exporting Database
1. Click on `hrms_db`
2. Click "Export" tab
3. Choose export method (Quick or Custom)
4. Select format (SQL recommended)
5. Click "Go"

## Biometric Integration

See [BIOMETRIC_SETUP_GUIDE.md](../BIOMETRIC_SETUP_GUIDE.md) for:
- Device registration
- User enrollment
- Authentication workflows
- Security configuration
- Device integration examples

## Troubleshooting

### Port Already in Use
```bash
# Change ports in docker-compose.yml
# For Laravel (default 8000):
ports:
  - "8001:80"  # Change 8000 to 8001

# For PHPMyAdmin (default 8080):
ports:
  - "8081:80"  # Change 8080 to 8081
```

### Permission Denied
```bash
docker-compose exec app chmod -R 775 storage bootstrap/cache
docker-compose exec app chown -R www-data:www-data storage bootstrap/cache
```

### MySQL Connection Refused
```bash
# Check if MySQL container is running
docker-compose ps

# Check MySQL logs
docker-compose logs mysql

# Restart MySQL
docker-compose restart mysql
```

### Composer Install Fails
```bash
# Clear composer cache
docker-compose exec app composer clear-cache

# Update composer
docker-compose exec app composer self-update

# Install with verbose output
docker-compose exec app composer install -vvv
```

## Production Deployment

### Security Checklist
- [ ] Set `APP_DEBUG=false`
- [ ] Use strong `APP_KEY`
- [ ] Use strong database passwords
- [ ] Enable HTTPS/SSL
- [ ] Configure firewall
- [ ] Set up regular backups
- [ ] Configure log rotation
- [ ] Enable rate limiting
- [ ] Use environment-specific .env
- [ ] Disable PHPMyAdmin in production or restrict access

### Performance Optimization
```bash
# Cache configuration
php artisan config:cache

# Cache routes
php artisan route:cache

# Cache views
php artisan view:cache

# Optimize autoloader
composer install --optimize-autoloader --no-dev
```

## Testing

```bash
# Run tests
php artisan test

# Run with coverage
php artisan test --coverage

# Run specific test
php artisan test --filter BiometricAuthenticationTest
```

## Support

For issues and questions:
1. Check logs in `storage/logs/laravel.log`
2. Review Docker logs: `docker-compose logs`
3. Check PHPMyAdmin for database issues
4. Review [BIOMETRIC_SETUP_GUIDE.md](../BIOMETRIC_SETUP_GUIDE.md)

## License

MIT License

## Contributors

Human Resource Management System with Biometric Authentication
