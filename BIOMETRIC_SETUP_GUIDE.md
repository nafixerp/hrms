# Biometric Authentication Setup Guide

## Overview

The HRMS system now includes comprehensive biometric authentication support for enhanced security and automated attendance tracking. The system supports multiple biometric modalities:

- **Fingerprint Recognition**
- **Face Recognition**
- **Iris Scanning**
- **Palm Vein Recognition**

## Features

### 1. Multi-Modal Biometric Support
- Support for multiple biometric types per user
- Primary and secondary biometric enrollment
- Device-agnostic template storage
- Encrypted biometric template storage

### 2. Secure Authentication
- Configurable match score thresholds (default: 85%)
- Liveness detection support
- AES-256 encryption for biometric templates
- Anti-spoofing measures

### 3. Access Control
- Role-based biometric permissions
- Time and location-based access restrictions
- Daily attempt limits
- Automatic lockout after failed attempts

### 4. Attendance Integration
- Biometric-verified attendance marking
- Automatic check-in/check-out via biometric devices
- Device and location tracking
- Match score logging for audit trails

### 5. Audit & Compliance
- Complete audit trail of all biometric operations
- Authentication logs with match scores
- Failed attempt tracking
- Device usage statistics

## Database Setup

### 1. Run the BiometricMigration

First, apply the biometric schema migration to your existing database:

```bash
mysql -u root -p hrms_db < database/biometric_migration.sql
```

This will create the following tables:
- `biometric_devices` - Biometric hardware device registry
- `biometric_enrollments` - User biometric template storage
- `biometric_auth_logs` - Authentication attempt logs
- `biometric_access_control` - User permissions and restrictions
- `biometric_security_settings` - System configuration
- `biometric_failed_attempts` - Lockout tracking

### 2. Configure Environment Variables

Add the following to your `.env` file:

```env
# Biometric Configuration
BIOMETRIC_ENCRYPTION_KEY=your-32-byte-encryption-key-here!!!
BIOMETRIC_MIN_MATCH_SCORE=85
BIOMETRIC_MAX_LOGIN_ATTEMPTS=3
BIOMETRIC_LOCKOUT_DURATION=30
```

**IMPORTANT**: Generate a secure 32-byte encryption key:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Device Registration

### Register a Biometric Device

Before users can enroll their biometrics, you need to register biometric devices:

```bash
curl -X POST http://localhost:3000/api/biometric/devices \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "device_name": "Main Entrance Fingerprint Scanner",
    "device_code": "FP001",
    "device_type": "fingerprint",
    "branch_id": 1,
    "location": "Main Entrance",
    "ip_address": "192.168.1.100",
    "port": 4370,
    "manufacturer": "ZKTeco",
    "device_model": "ZK-FP700",
    "serial_number": "ZK123456789"
  }'
```

**Supported Device Types:**
- `fingerprint` - Fingerprint scanners
- `face_recognition` - Face recognition cameras
- `iris_scan` - Iris scanners
- `palm_vein` - Palm vein readers

## User Enrollment

### Step 1: Capture Biometric Template

Using your biometric device SDK, capture the user's biometric template. The template should be in a vendor-neutral format (ISO standard recommended).

### Step 2: Enroll Biometric

```bash
curl -X POST http://localhost:3000/api/biometric/enroll \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": 1,
    "staff_id": 1,
    "biometric_type": "fingerprint",
    "template_data": {
      "minutiae": "...",
      "features": "..."
    },
    "finger_position": "right_index",
    "quality_score": 92,
    "device_id": 1,
    "template_format": "ISO_19794-2",
    "template_version": "1.0",
    "is_primary": true
  }'
```

**Quality Score Requirements:**
- Minimum quality score: 70% (configurable)
- Recommended: 80% or higher for better accuracy
- Perfect enrollment: 90%+

**Finger Positions (for fingerprint):**
- `left_thumb`, `left_index`, `left_middle`, `left_ring`, `left_little`
- `right_thumb`, `right_index`, `right_middle`, `right_ring`, `right_little`

### Step 3: Configure Access Control

After enrollment, configure user's biometric permissions:

```bash
curl -X PUT http://localhost:3000/api/biometric/access-control/1 \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "access_level": "full",
    "can_login_with_biometric": true,
    "can_mark_attendance": true,
    "can_access_payroll": false,
    "allowed_time_start": "06:00:00",
    "allowed_time_end": "22:00:00",
    "allowed_days": ["monday", "tuesday", "wednesday", "thursday", "friday"],
    "max_daily_attempts": 10,
    "require_password_with_biometric": false
  }'
```

## Authentication Workflows

### Workflow 1: Biometric Login

```bash
# Step 1: Capture biometric from device
# Step 2: Authenticate
curl -X POST http://localhost:3000/api/biometric/authenticate \
  -H "Content-Type: application/json" \
  -d '{
    "template_data": {
      "minutiae": "...",
      "features": "..."
    },
    "biometric_type": "fingerprint",
    "device_id": 1,
    "finger_position": "right_index",
    "auth_type": "login"
  }'

# Response includes:
# - User information
# - Match score
# - Authentication log ID
# - You can then issue a JWT token for the session
```

### Workflow 2: Biometric Attendance (Check-in)

```bash
# Step 1: Authenticate via biometric
curl -X POST http://localhost:3000/api/biometric/authenticate \
  -H "Content-Type: application/json" \
  -d '{
    "template_data": {...},
    "biometric_type": "fingerprint",
    "device_id": 1,
    "auth_type": "attendance_checkin"
  }'

# Step 2: Mark attendance with biometric verification
curl -X POST http://localhost:3000/api/attendance \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "staff_id": 1,
    "attendance_date": "2026-01-22",
    "check_in": "09:00:00",
    "status": "present",
    "verified_by_biometric": true,
    "biometric_device_id": 1,
    "biometric_auth_log_id": 123,
    "biometric_match_score": 95.5
  }'
```

### Workflow 3: Biometric Check-out

```bash
# Authenticate and mark check-out
curl -X POST http://localhost:3000/api/biometric/authenticate \
  -H "Content-Type: application/json" \
  -d '{
    "template_data": {...},
    "biometric_type": "fingerprint",
    "device_id": 1,
    "auth_type": "attendance_checkout"
  }'

# Then update attendance with check-out time
curl -X POST http://localhost:3000/api/attendance \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "staff_id": 1,
    "attendance_date": "2026-01-22",
    "check_out": "18:00:00",
    "verified_by_biometric": true,
    "biometric_device_id": 1,
    "biometric_auth_log_id": 124,
    "biometric_match_score": 94.2
  }'
```

## Security Configuration

### Update Security Settings

You can update biometric security settings via the database or API:

```sql
-- Update minimum match score
UPDATE biometric_security_settings
SET setting_value = '90'
WHERE setting_key = 'min_match_score';

-- Enable liveness detection
UPDATE biometric_security_settings
SET setting_value = 'true'
WHERE setting_key = 'enable_liveness_detection';

-- Change lockout duration
UPDATE biometric_security_settings
SET setting_value = '60'
WHERE setting_key = 'lockout_duration_minutes';
```

### Key Security Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `min_match_score` | 85 | Minimum match score (0-100) for authentication |
| `max_login_attempts` | 3 | Failed attempts before lockout |
| `lockout_duration_minutes` | 30 | Account lockout duration |
| `min_enrollment_quality` | 70 | Minimum quality for enrollment |
| `enable_liveness_detection` | true | Anti-spoofing protection |
| `enable_template_encryption` | true | Encrypt biometric templates |
| `template_expiry_days` | 365 | Days until re-enrollment required |

## Reporting & Monitoring

### Get Enrollment Statistics

```bash
curl http://localhost:3000/api/biometric/enrollments/stats \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

### Get Authentication Logs

```bash
curl "http://localhost:3000/api/biometric/logs?from_date=2026-01-01&to_date=2026-01-31" \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

### Get Device Statistics

```bash
curl http://localhost:3000/api/biometric/devices/stats \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

### Get Authentication Statistics

```bash
curl "http://localhost:3000/api/biometric/stats/auth?from_date=2026-01-01&to_date=2026-01-31" \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

## Integration with Biometric Devices

### Supported Integration Methods

1. **SDK Integration** - Use vendor SDKs for direct device communication
2. **Web API** - Many modern devices provide REST APIs
3. **WebSocket** - Real-time biometric capture
4. **MQTT** - IoT device integration

### Example: ZKTeco Device Integration

```javascript
// Pseudo-code for ZKTeco integration
const zktecoSDK = require('zkteco-sdk');

// Connect to device
const device = await zktecoSDK.connect({
  ip: '192.168.1.100',
  port: 4370
});

// Capture fingerprint
device.on('fingerprint', async (templateData) => {
  // Send to HRMS API
  const response = await fetch('http://localhost:3000/api/biometric/authenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      template_data: templateData,
      biometric_type: 'fingerprint',
      device_id: 1,
      auth_type: 'attendance_checkin'
    })
  });

  const result = await response.json();

  if (result.success) {
    // Mark attendance automatically
    await markAttendance(result.data.user.staff_id, result.data.auth_log_id);
  }
});
```

## Troubleshooting

### Issue: "Quality too low" error

**Solution:**
- Ensure finger/face is clean and dry
- Adjust device sensitivity
- Recapture biometric template
- Lower `min_enrollment_quality` threshold (not recommended for production)

### Issue: "Account locked" error

**Solution:**
- Wait for lockout duration to expire
- Admin can manually unlock:
  ```sql
  DELETE FROM biometric_failed_attempts WHERE user_id = 1;
  ```

### Issue: Low match scores

**Solution:**
- Re-enroll with higher quality templates
- Ensure same finger/biometric is used
- Check device calibration
- Clean biometric sensor

### Issue: Template encryption errors

**Solution:**
- Verify `BIOMETRIC_ENCRYPTION_KEY` is exactly 32 bytes
- Ensure key is consistent across all servers
- Never change the key after enrollment (templates cannot be decrypted)

## Best Practices

1. **Enrollment**
   - Enroll multiple fingers per user (redundancy)
   - Require quality score ≥ 80%
   - Capture 2-3 samples and merge templates
   - Re-enroll annually for better accuracy

2. **Security**
   - Always encrypt biometric templates
   - Use HTTPS for all biometric API calls
   - Implement liveness detection
   - Regular security audits of biometric logs

3. **Performance**
   - Index biometric templates appropriately
   - Cache frequently accessed templates
   - Use database connection pooling
   - Monitor match performance

4. **Compliance**
   - Follow GDPR/local privacy regulations
   - Obtain explicit consent for biometric collection
   - Provide opt-out mechanisms
   - Securely delete templates when users leave

5. **User Experience**
   - Provide clear enrollment instructions
   - Show match score feedback
   - Allow fallback authentication methods
   - Multi-modal support for accessibility

## API Reference

See `API_DOCUMENTATION.md` section on Biometric Authentication for complete API reference.

## Support

For issues or questions:
1. Check logs in `logs/app.log`
2. Review biometric_auth_logs table for authentication details
3. Contact system administrator
4. Review vendor device documentation
