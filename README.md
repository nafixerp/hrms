# HRMS - Human Resource Management System

A comprehensive Human Resource Management System with advanced payroll processing, incentive calculations, staff management, and leave management.

## Features

### Core Modules

- **User Management**: Multi-role authentication (Admin, Manager, Staff) with JWT-based security
- **Staff Management**: Complete employee lifecycle management with joining, designation, and department tracking
- **Branch & Department Management**: Multi-location and department-wise organization
- **Salary Packages**: Flexible salary structures with allowances and deductions
- **Attendance Tracking**: Daily attendance with overtime, late tracking, and duty schedules
- **Payroll Processing**: Automated monthly payroll generation with deductions and incentives
- **Leave Management**: Leave application, approval workflow, and balance tracking
- **Incentive System**: Advanced incentive calculation based on multiple schemes
- **Sales Tracking**: Sales transaction recording for incentive calculations
- **Social Media Management**: Track social media posts and engagement for marketing
- **Reporting & Analytics**: Dashboard statistics and management monitoring
- **Biometric Authentication**: Multi-modal biometric authentication for secure access and automated attendance

### Biometric Authentication

The system includes comprehensive biometric authentication support:

- **Multi-Modal Support**: Fingerprint, Face Recognition, Iris Scan, Palm Vein
- **Secure Login**: Biometric-based authentication with configurable match thresholds
- **Automated Attendance**: Biometric-verified check-in/check-out
- **Access Control**: Role-based permissions with time and location restrictions
- **Device Management**: Support for multiple biometric devices across branches
- **Audit Trail**: Complete logging of all biometric authentication attempts
- **Security Features**:
  - AES-256 encrypted template storage
  - Liveness detection support
  - Anti-spoofing measures
  - Automatic lockout after failed attempts
  - Configurable security settings

For detailed setup instructions, see [BIOMETRIC_SETUP_GUIDE.md](BIOMETRIC_SETUP_GUIDE.md)

### Incentive Schemes (Based on Your Requirements)

The system implements the following incentive schemes as per your handwritten notes:

#### 1. **Studex Scheme**
- Per Piece: ₹25/- per individual item

#### 2. **PIMS Scheme**
- Individual: 0.4% of sales value
- Managers: 0.3% of sales value

#### 3. **18K Scheme**
- Individual: 0.6% of sales value
- Common: 0.4% of sales value

#### 4. **Premium Scheme**
- Individual: 0.5% of sales value
- Managers: 0.3% of sales value

#### 5. **Gold Scheme** (Target Based)
- Daily target based: Per gram/2
- Sales Department: Full share
- Other Departments: 50% share

#### 6. **Diamond Scheme**
- Individual: 1% of sales value
- Common: 0.15% of sales value
- Distribution: Managers (2), Cash (1.5), Sales (1), Others (0.5)

#### 7. **3g Item Scheme**
- Individual: Per gram/3 Rs
- Common: 3 Rs/gram
- Same distribution as Diamond

#### 8. **Urgent Scheme**
- Individual: 1% of sales value
- Managers: 0.25% of sales value

#### 9. **Precious Scheme**
- Individual: 0.5% of sales value
- Managers: 0.3% of sales value

#### 10. **Silver Scheme**
- Individual: 6% of sales value
- Managers: 2% of sales value

## Technology Stack

- **Backend**: Node.js with Express.js
- **Database**: MySQL 8.0+
- **Authentication**: JWT (JSON Web Tokens)
- **Password Hashing**: bcryptjs
- **Logging**: Winston
- **Security**: Helmet, CORS, Rate Limiting
- **Validation**: express-validator

## Prerequisites

- Node.js >= 18.0.0
- MySQL >= 8.0
- npm >= 9.0.0

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd hrms
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```

   Edit `.env` file with your database credentials and configuration:
   ```
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=hrms_db
   JWT_SECRET=your_jwt_secret_key

   # Biometric Authentication (optional)
   BIOMETRIC_ENCRYPTION_KEY=generate-a-secure-32-byte-key
   BIOMETRIC_MIN_MATCH_SCORE=85
   ```

4. **Create database and run schema**
   ```bash
   # Create database
   mysql -u root -p -e "CREATE DATABASE hrms_db;"

   # Import main schema
   mysql -u root -p hrms_db < database/schema.sql

   # Import biometric authentication schema (optional but recommended)
   mysql -u root -p hrms_db < database/biometric_migration.sql
   ```

5. **Start the server**
   ```bash
   # Development mode
   npm run dev

   # Production mode
   npm start
   ```

The server will start on `http://localhost:3000`

## API Documentation

### Authentication

#### Register User
```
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
```
POST /api/auth/login
Content-Type: application/json

{
  "username": "john_doe",
  "password": "password123"
}

Response:
{
  "success": true,
  "data": {
    "user": { ... },
    "accessToken": "...",
    "refreshToken": "..."
  }
}
```

#### Get Profile
```
GET /api/auth/profile
Authorization: Bearer <access_token>
```

### Staff Management

#### Get All Staff
```
GET /api/staff?page=1&pageSize=20&department_id=1&search=john
Authorization: Bearer <access_token>
```

#### Create Staff
```
POST /api/staff
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "employee_code": "EMP001",
  "first_name": "John",
  "last_name": "Doe",
  "email": "john@example.com",
  "phone": "1234567890",
  "department_id": 1,
  "branch_id": 1,
  "designation": "Sales Executive",
  "joining_date": "2024-01-01",
  "username": "john_doe",
  "password": "password123"
}
```

### Attendance

#### Mark Attendance
```
POST /api/attendance
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "staff_id": 1,
  "attendance_date": "2024-01-22",
  "check_in": "09:00:00",
  "check_out": "18:00:00",
  "status": "present",
  "overtime_hours": 2,
  "late_minutes": 15
}
```

#### Get Attendance Summary
```
GET /api/attendance/summary?month=1&year=2024&staff_id=1
Authorization: Bearer <access_token>
```

### Payroll

#### Generate Monthly Payroll
```
POST /api/payroll/generate
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "month": 1,
  "year": 2024
}
```

#### Get Payroll Records
```
GET /api/payroll?month=1&year=2024&staff_id=1
Authorization: Bearer <access_token>
```

### Incentives

#### Calculate Monthly Incentives
```
POST /api/incentives/calculate
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "month": 1,
  "year": 2024
}
```

#### Get Incentive Calculations
```
GET /api/incentives/calculations?month=1&year=2024&staff_id=1
Authorization: Bearer <access_token>
```

#### Get Staff Incentive Summary
```
GET /api/incentives/staff/1/summary?year=2024
Authorization: Bearer <access_token>
```

### Sales

#### Create Sale Transaction
```
POST /api/sales
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "transaction_code": "TXN001",
  "transaction_date": "2024-01-22",
  "staff_id": 1,
  "department_id": 1,
  "product_category_id": 1,
  "product_name": "Gold Ring",
  "quantity": 1,
  "weight_grams": 10,
  "sale_value": 50000
}
```

### Leave Management

#### Apply for Leave
```
POST /api/leave/apply
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "staff_id": 1,
  "leave_type_id": 1,
  "from_date": "2024-01-25",
  "to_date": "2024-01-27",
  "reason": "Personal work"
}
```

#### Approve/Reject Leave
```
PUT /api/leave/applications/1
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "status": "approved",
  "rejection_reason": ""
}
```

## Project Structure

```
hrms/
├── database/
│   └── schema.sql              # Database schema with tables and initial data
├── src/
│   ├── config/
│   │   ├── config.js           # Application configuration
│   │   └── database.js         # Database connection pool
│   ├── controllers/            # Request handlers
│   │   ├── authController.js
│   │   ├── staffController.js
│   │   ├── incentiveController.js
│   │   ├── payrollController.js
│   │   └── ...
│   ├── middleware/             # Express middleware
│   │   ├── auth.js             # JWT authentication
│   │   ├── errorHandler.js     # Error handling
│   │   └── validate.js         # Request validation
│   ├── routes/                 # API routes
│   │   ├── authRoutes.js
│   │   ├── staffRoutes.js
│   │   └── ...
│   ├── utils/                  # Utility functions
│   │   ├── logger.js           # Winston logger
│   │   ├── response.js         # API response helpers
│   │   └── dateHelper.js       # Date utilities
│   └── server.js               # Application entry point
├── logs/                       # Application logs
├── .env                        # Environment variables
├── .env.example                # Environment template
├── .gitignore                  # Git ignore rules
├── package.json                # NPM dependencies
└── README.md                   # This file
```

## Database Schema

The system uses a comprehensive MySQL database with the following main tables:

- `users` - User accounts and authentication
- `staff` - Employee information
- `branches` - Company branches/locations
- `departments` - Organizational departments
- `salary_packages` - Salary structures
- `attendance` - Daily attendance records
- `payroll` - Monthly payroll records
- `leave_types` - Leave type definitions
- `leave_applications` - Leave requests
- `leave_balance` - Leave balance tracking
- `incentive_schemes` - Incentive configuration
- `sales_transactions` - Sales records
- `incentive_calculations` - Calculated incentives
- `social_media_posts` - Social media content tracking

## Security Features

- JWT-based authentication
- Password hashing with bcryptjs
- Role-based access control (RBAC)
- Helmet for HTTP headers security
- CORS protection
- Rate limiting
- Input validation
- SQL injection prevention
- Audit logging

## Default Users

After running the schema, you can create your first admin user via the register endpoint or directly in the database.

## Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon
- `npm test` - Run tests
- `npm run lint` - Run ESLint

## Logging

Application logs are stored in the `logs/` directory:
- `app.log` - General application logs
- `error.log` - Error logs only
- `exceptions.log` - Uncaught exceptions
- `rejections.log` - Unhandled promise rejections

## Contributing

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## Support

For issues and questions, please create an issue in the repository.

## License

MIT License
