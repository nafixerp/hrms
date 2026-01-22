# HRMS API Documentation

## Base URL
```
http://localhost:3000/api
```

## Authentication

All endpoints (except register and login) require JWT authentication via Bearer token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

## Response Format

### Success Response
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... }
}
```

### Error Response
```json
{
  "success": false,
  "message": "Error message",
  "errors": [ ... ]
}
```

### Paginated Response
```json
{
  "success": true,
  "message": "Data retrieved successfully",
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

## Endpoints

### Authentication (`/api/auth`)

#### POST /register
Register a new user

**Request Body:**
```json
{
  "username": "string (min 3 chars)",
  "email": "string (valid email)",
  "password": "string (min 6 chars)",
  "role": "admin|manager|staff (optional, default: staff)"
}
```

#### POST /login
Login and get access tokens

**Request Body:**
```json
{
  "username": "string (username or email)",
  "password": "string"
}
```

**Response:**
```json
{
  "user": {
    "id": 1,
    "username": "john_doe",
    "email": "john@example.com",
    "role": "staff"
  },
  "accessToken": "jwt_token",
  "refreshToken": "refresh_token"
}
```

#### POST /refresh-token
Refresh expired access token

**Request Body:**
```json
{
  "refreshToken": "string"
}
```

#### POST /change-password
Change current user's password (requires authentication)

**Request Body:**
```json
{
  "currentPassword": "string",
  "newPassword": "string (min 6 chars)"
}
```

#### GET /profile
Get current user's profile (requires authentication)

---

### Staff Management (`/api/staff`)

#### GET /
Get all staff with pagination and filters

**Query Parameters:**
- `page` (number) - Page number (default: 1)
- `pageSize` (number) - Items per page (default: 20, max: 100)
- `department_id` (number) - Filter by department
- `branch_id` (number) - Filter by branch
- `is_active` (boolean) - Filter by active status
- `search` (string) - Search in name, email, employee code

**Permissions:** All authenticated users

#### GET /stats
Get staff statistics (requires admin/manager role)

**Response:**
```json
{
  "overall": {
    "total_staff": 100,
    "active_staff": 95,
    "inactive_staff": 5,
    "permanent_staff": 80,
    "contract_staff": 15,
    "temporary_staff": 5
  },
  "byDepartment": [...],
  "byBranch": [...]
}
```

#### GET /:id
Get single staff member details

**Permissions:** All authenticated users

#### POST /
Create new staff member (requires admin/manager role)

**Request Body:**
```json
{
  "employee_code": "string (required, unique)",
  "first_name": "string (required)",
  "last_name": "string (required)",
  "date_of_birth": "date (YYYY-MM-DD)",
  "gender": "male|female|other",
  "phone": "string",
  "alternate_phone": "string",
  "email": "string (email)",
  "address": "string",
  "city": "string",
  "state": "string",
  "pincode": "string",
  "department_id": "number",
  "branch_id": "number",
  "designation": "string (required)",
  "joining_date": "date (required, YYYY-MM-DD)",
  "employment_type": "permanent|contract|temporary",
  "username": "string (optional, for user account)",
  "password": "string (optional, for user account)",
  "role": "admin|manager|staff (optional, default: staff)"
}
```

#### PUT /:id
Update staff member (requires admin/manager role)

#### DELETE /:id
Deactivate staff member (requires admin role)

---

### Branches (`/api/branches`)

#### GET /
Get all active branches

#### POST /
Create new branch (requires admin role)

**Request Body:**
```json
{
  "branch_name": "string",
  "branch_code": "string (unique)",
  "location": "string",
  "address": "string",
  "city": "string",
  "state": "string",
  "pincode": "string",
  "phone": "string"
}
```

#### PUT /:id
Update branch (requires admin role)

---

### Departments (`/api/departments`)

#### GET /
Get all active departments with branch info

#### POST /
Create new department (requires admin role)

**Request Body:**
```json
{
  "department_name": "string",
  "department_code": "string (unique)",
  "branch_id": "number",
  "is_workshop": "boolean",
  "description": "string"
}
```

#### PUT /:id
Update department (requires admin role)

---

### Salary Packages (`/api/salary/packages`)

#### GET /
Get salary packages

**Query Parameters:**
- `staff_id` (number) - Filter by staff member

#### POST /
Create new salary package (requires admin/manager role)

**Request Body:**
```json
{
  "staff_id": "number (required)",
  "basic_salary": "decimal (required)",
  "hra": "decimal",
  "conveyance": "decimal",
  "medical_allowance": "decimal",
  "special_allowance": "decimal",
  "other_allowance": "decimal",
  "pf_employee": "decimal",
  "pf_employer": "decimal",
  "esi": "decimal",
  "professional_tax": "decimal",
  "tds": "decimal",
  "other_deductions": "decimal",
  "effective_from": "date (required, YYYY-MM-DD)",
  "effective_to": "date (YYYY-MM-DD)"
}
```

---

### Attendance (`/api/attendance`)

#### POST /
Mark attendance (requires admin/manager role)

**Request Body:**
```json
{
  "staff_id": "number (required)",
  "attendance_date": "date (required, YYYY-MM-DD)",
  "check_in": "time (HH:MM:SS)",
  "check_out": "time (HH:MM:SS)",
  "status": "present|absent|half_day|on_leave|holiday|week_off",
  "overtime_hours": "decimal",
  "late_minutes": "number"
}
```

#### GET /
Get attendance records

**Query Parameters:**
- `staff_id` (number) - Filter by staff
- `month` (number) - Filter by month (1-12)
- `year` (number) - Filter by year
- `from_date` (date) - Start date
- `to_date` (date) - End date

#### GET /summary
Get attendance summary

**Query Parameters:**
- `staff_id` (number) - Filter by staff
- `month` (number, required) - Month (1-12)
- `year` (number, required) - Year

---

### Payroll (`/api/payroll`)

#### POST /generate
Generate monthly payroll (requires admin/manager role)

**Request Body:**
```json
{
  "month": "number (1-12, required)",
  "year": "number (required)",
  "staff_id": "number (optional, generate for specific staff)"
}
```

#### GET /
Get payroll records

**Query Parameters:**
- `month` (number) - Filter by month
- `year` (number) - Filter by year
- `staff_id` (number) - Filter by staff
- `payment_status` (string) - pending|processed|paid|on_hold

#### PUT /:id/status
Update payroll payment status (requires admin/manager role)

**Request Body:**
```json
{
  "payment_status": "pending|processed|paid|on_hold",
  "payment_date": "date (YYYY-MM-DD)",
  "payment_mode": "bank_transfer|cash|cheque"
}
```

---

### Leave Management (`/api/leave`)

#### GET /types
Get all leave types

#### POST /apply
Apply for leave

**Request Body:**
```json
{
  "staff_id": "number (required)",
  "leave_type_id": "number (required)",
  "from_date": "date (required, YYYY-MM-DD)",
  "to_date": "date (required, YYYY-MM-DD)",
  "reason": "string (required)"
}
```

#### GET /applications
Get leave applications

**Query Parameters:**
- `staff_id` (number) - Filter by staff
- `status` (string) - pending|approved|rejected|cancelled

#### PUT /applications/:id
Approve or reject leave application (requires admin/manager role)

**Request Body:**
```json
{
  "status": "approved|rejected",
  "rejection_reason": "string (required if rejected)"
}
```

#### GET /balance
Get leave balance

**Query Parameters:**
- `staff_id` (number) - Filter by staff
- `year` (number) - Filter by year (default: current year)

---

### Incentives (`/api/incentives`)

#### GET /schemes
Get all incentive schemes

**Query Parameters:**
- `is_active` (boolean) - Filter by active status
- `scheme_type` (string) - Filter by type
- `product_category_id` (number) - Filter by category

#### POST /schemes
Create incentive scheme (requires admin/manager role)

**Request Body:**
```json
{
  "scheme_name": "string (required)",
  "scheme_code": "string (required, unique)",
  "product_category_id": "number",
  "scheme_type": "studex|pims|18k|premium|gold|diamond|3g_item|urgent|precious|silver",
  "calculation_basis": "per_piece|per_gram|percentage|target_based",
  "individual_rate": "decimal",
  "manager_rate": "decimal",
  "common_rate": "decimal",
  "individual_percentage": "decimal",
  "manager_percentage": "decimal",
  "common_percentage": "decimal",
  "effective_from": "date (required, YYYY-MM-DD)",
  "effective_to": "date (YYYY-MM-DD)"
}
```

#### POST /calculate
Calculate monthly incentives (requires admin/manager role)

**Request Body:**
```json
{
  "month": "number (1-12, required)",
  "year": "number (required)",
  "staff_id": "number (optional)",
  "scheme_id": "number (optional)"
}
```

#### GET /calculations
Get incentive calculations

**Query Parameters:**
- `month` (number) - Filter by month
- `year` (number) - Filter by year
- `staff_id` (number) - Filter by staff
- `status` (string) - calculated|approved|paid|on_hold
- `scheme_type` (string) - Filter by scheme type

#### PUT /calculations/:id/approve
Approve incentive calculation (requires admin/manager role)

#### GET /staff/:staff_id/summary
Get staff incentive summary

**Query Parameters:**
- `year` (number) - Filter by year

---

### Sales (`/api/sales`)

#### POST /
Create sale transaction

**Request Body:**
```json
{
  "transaction_code": "string (required, unique)",
  "transaction_date": "date (required, YYYY-MM-DD)",
  "staff_id": "number (required)",
  "department_id": "number",
  "product_category_id": "number (required)",
  "product_name": "string",
  "quantity": "decimal",
  "weight_grams": "decimal",
  "sale_value": "decimal (required)",
  "cost_value": "decimal",
  "customer_name": "string",
  "customer_phone": "string"
}
```

#### GET /
Get sales transactions

**Query Parameters:**
- `staff_id` (number) - Filter by staff
- `department_id` (number) - Filter by department
- `product_category_id` (number) - Filter by category
- `from_date` (date) - Start date
- `to_date` (date) - End date

#### GET /summary
Get sales summary

**Query Parameters:**
- `staff_id` (number) - Filter by staff
- `month` (number) - Filter by month
- `year` (number) - Filter by year

---

### Reports (`/api/reports`)

#### GET /dashboard
Get dashboard statistics

**Response:**
```json
{
  "staff": {
    "total": 100,
    "active": 95
  },
  "payroll": {
    "total_payroll": 500000,
    "payroll_count": 95
  },
  "incentives": {
    "total_incentives": 50000,
    "incentive_count": 120
  },
  "sales": {
    "total_sales": 1000000,
    "transaction_count": 500
  }
}
```

---

### Social Media (`/api/social-media`)

#### POST /
Create social media post

**Request Body:**
```json
{
  "post_type": "story|feed|reel|status",
  "platform": "instagram|facebook|whatsapp|twitter",
  "post_title": "string",
  "post_description": "string",
  "media_url": "string",
  "scheduled_time": "datetime",
  "status": "draft|scheduled|posted|failed"
}
```

#### GET /
Get social media posts

**Query Parameters:**
- `status` (string) - Filter by status
- `platform` (string) - Filter by platform

---

### Users (`/api/users`)

#### GET /
Get all users (requires admin role)

**Query Parameters:**
- `role` (string) - admin|manager|staff
- `is_active` (boolean)

#### PUT /:id
Update user (requires admin role)

**Request Body:**
```json
{
  "role": "admin|manager|staff",
  "is_active": "boolean"
}
```

---

## Error Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request / Validation Error
- `401` - Unauthorized / Invalid Credentials
- `403` - Forbidden / Insufficient Permissions
- `404` - Not Found
- `409` - Conflict / Duplicate Entry
- `500` - Internal Server Error

## Rate Limiting

API requests are limited to 100 requests per 15 minutes per IP address.

## Notes

1. All date fields should be in `YYYY-MM-DD` format
2. All time fields should be in `HH:MM:SS` format
3. All datetime fields should be in ISO 8601 format
4. Decimal fields accept up to 2 decimal places for currency
5. Pagination defaults: page=1, pageSize=20, max pageSize=100
