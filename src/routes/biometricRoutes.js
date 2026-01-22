const express = require('express');
const { body } = require('express-validator');
const biometricController = require('../controllers/biometricController');
const { authenticateToken, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// ============================================
// PUBLIC ROUTES (No authentication required)
// ============================================

// Biometric authentication (login/verification without password)
router.post(
  '/authenticate',
  validate([
    body('template_data').notEmpty().withMessage('Biometric template data is required'),
    body('biometric_type')
      .isIn(['fingerprint', 'face_recognition', 'iris_scan', 'palm_vein'])
      .withMessage('Invalid biometric type'),
    body('device_id').isInt().withMessage('Valid device ID is required'),
    body('auth_type')
      .optional()
      .isIn(['login', 'attendance_checkin', 'attendance_checkout', 'verification', 'access_control'])
      .withMessage('Invalid authentication type')
  ]),
  biometricController.authenticateBiometric
);

// ============================================
// AUTHENTICATED ROUTES
// ============================================

router.use(authenticateToken);

// ============================================
// DEVICE MANAGEMENT ROUTES
// ============================================

// Get all biometric devices
router.get('/devices', biometricController.getDevices);

// Register new biometric device (admin only)
router.post(
  '/devices',
  authorize('admin'),
  validate([
    body('device_name').trim().notEmpty().withMessage('Device name is required'),
    body('device_code').trim().notEmpty().withMessage('Device code is required'),
    body('device_type')
      .isIn(['fingerprint', 'face_recognition', 'iris_scan', 'palm_vein'])
      .withMessage('Invalid device type'),
    body('branch_id').optional().isInt().withMessage('Invalid branch ID'),
    body('department_id').optional().isInt().withMessage('Invalid department ID')
  ]),
  biometricController.registerDevice
);

// Update device (admin only)
router.put(
  '/devices/:id',
  authorize('admin'),
  biometricController.updateDevice
);

// Get device statistics (admin/manager)
router.get(
  '/devices/stats',
  authorize('admin', 'manager'),
  biometricController.getDeviceStats
);

// ============================================
// ENROLLMENT ROUTES
// ============================================

// Enroll biometric for a user (admin/manager or self-enrollment)
router.post(
  '/enroll',
  validate([
    body('user_id').isInt().withMessage('Valid user ID is required'),
    body('staff_id').isInt().withMessage('Valid staff ID is required'),
    body('biometric_type')
      .isIn(['fingerprint', 'face_recognition', 'iris_scan', 'palm_vein'])
      .withMessage('Invalid biometric type'),
    body('template_data').notEmpty().withMessage('Biometric template data is required'),
    body('quality_score').isInt({ min: 0, max: 100 }).withMessage('Quality score must be between 0-100'),
    body('device_id').isInt().withMessage('Valid device ID is required'),
    body('finger_position')
      .optional()
      .isIn([
        'left_thumb', 'left_index', 'left_middle', 'left_ring', 'left_little',
        'right_thumb', 'right_index', 'right_middle', 'right_ring', 'right_little'
      ])
      .withMessage('Invalid finger position'),
    body('iris_eye')
      .optional()
      .isIn(['left', 'right', 'both'])
      .withMessage('Invalid iris eye'),
    body('palm_hand')
      .optional()
      .isIn(['left', 'right', 'both'])
      .withMessage('Invalid palm hand')
  ]),
  biometricController.enrollBiometric
);

// Get user's biometric enrollments
router.get(
  '/enrollments/user/:user_id',
  biometricController.getUserEnrollments
);

// Delete/deactivate enrollment (admin/manager)
router.delete(
  '/enrollments/:id',
  authorize('admin', 'manager'),
  biometricController.deleteEnrollment
);

// Get enrollment statistics (admin/manager)
router.get(
  '/enrollments/stats',
  authorize('admin', 'manager'),
  biometricController.getEnrollmentStats
);

// ============================================
// ACCESS CONTROL ROUTES
// ============================================

// Get user's access control settings
router.get(
  '/access-control/:user_id',
  biometricController.getAccessControl
);

// Update access control (admin only)
router.put(
  '/access-control/:user_id',
  authorize('admin'),
  validate([
    body('access_level')
      .optional()
      .isIn(['full', 'attendance_only', 'restricted', 'custom'])
      .withMessage('Invalid access level'),
    body('can_login_with_biometric').optional().isBoolean(),
    body('can_mark_attendance').optional().isBoolean(),
    body('can_access_payroll').optional().isBoolean(),
    body('can_approve_leaves').optional().isBoolean(),
    body('can_view_reports').optional().isBoolean(),
    body('require_password_with_biometric').optional().isBoolean(),
    body('require_otp_with_biometric').optional().isBoolean()
  ]),
  biometricController.updateAccessControl
);

// ============================================
// REPORTING & LOGS ROUTES
// ============================================

// Get authentication logs
router.get('/logs', biometricController.getAuthLogs);

// Get authentication statistics (admin/manager)
router.get(
  '/stats/auth',
  authorize('admin', 'manager'),
  biometricController.getAuthStats
);

module.exports = router;
