const { query } = require('../config/database');
const logger = require('../utils/logger');

// Verify biometric authentication for protected operations
const verifyBiometricAuth = async (req, res, next) => {
  try {
    const { biometric_auth_id } = req.body;
    const userId = req.user.id;

    if (!biometric_auth_id) {
      return res.status(400).json({
        success: false,
        message: 'Biometric authentication required for this operation'
      });
    }

    // Verify the biometric auth log exists and is recent (within last 5 minutes)
    const authLog = await query(
      `SELECT bal.*, bac.require_password_with_biometric, bac.require_otp_with_biometric
       FROM biometric_auth_logs bal
       LEFT JOIN biometric_access_control bac ON bal.user_id = bac.user_id
       WHERE bal.id = ?
         AND bal.user_id = ?
         AND bal.auth_status = 'success'
         AND bal.auth_timestamp >= DATE_SUB(NOW(), INTERVAL 5 MINUTE)`,
      [biometric_auth_id, userId]
    );

    if (authLog.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired biometric authentication'
      });
    }

    // Attach biometric auth info to request
    req.biometricAuth = authLog[0];

    next();
  } catch (error) {
    logger.error('Biometric verification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Biometric verification failed'
    });
  }
};

// Check if user has biometric enabled and required
const requireBiometric = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const userBiometric = await query(
      'SELECT biometric_enabled, require_biometric FROM users WHERE id = ?',
      [userId]
    );

    if (userBiometric.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = userBiometric[0];

    if (user.require_biometric && !user.biometric_enabled) {
      return res.status(403).json({
        success: false,
        message: 'Biometric enrollment required for this account'
      });
    }

    req.userBiometric = user;
    next();
  } catch (error) {
    logger.error('Biometric requirement check error:', error);
    return res.status(500).json({
      success: false,
      message: 'Biometric requirement check failed'
    });
  }
};

// Check biometric access permissions
const checkBiometricPermission = (permission) => {
  return async (req, res, next) => {
    try {
      const userId = req.user.id;

      const accessControl = await query(
        `SELECT * FROM biometric_access_control
         WHERE user_id = ? AND is_active = TRUE
         AND (effective_to IS NULL OR effective_to >= CURDATE())`,
        [userId]
      );

      if (accessControl.length === 0) {
        return res.status(403).json({
          success: false,
          message: 'No biometric access control configured'
        });
      }

      const access = accessControl[0];

      // Check specific permission
      const permissionMap = {
        login: 'can_login_with_biometric',
        attendance: 'can_mark_attendance',
        payroll: 'can_access_payroll',
        leave_approval: 'can_approve_leaves',
        reports: 'can_view_reports'
      };

      const permissionField = permissionMap[permission];

      if (!permissionField || !access[permissionField]) {
        return res.status(403).json({
          success: false,
          message: `Biometric access denied for ${permission}`
        });
      }

      // Check time restrictions
      if (access.allowed_time_start && access.allowed_time_end) {
        const now = new Date();
        const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;

        if (currentTime < access.allowed_time_start || currentTime > access.allowed_time_end) {
          return res.status(403).json({
            success: false,
            message: 'Biometric access denied - outside allowed time window'
          });
        }
      }

      // Check day restrictions
      if (access.allowed_days) {
        try {
          const allowedDays = JSON.parse(access.allowed_days);
          const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
          const currentDay = days[new Date().getDay()];

          if (!allowedDays.includes(currentDay)) {
            return res.status(403).json({
              success: false,
              message: 'Biometric access denied - outside allowed days'
            });
          }
        } catch (err) {
          logger.error('Error parsing allowed_days:', err);
        }
      }

      // Check daily attempt limits
      const todayAttempts = await query(
        `SELECT COUNT(*) as attempt_count
         FROM biometric_auth_logs
         WHERE user_id = ?
           AND DATE(auth_timestamp) = CURDATE()`,
        [userId]
      );

      if (todayAttempts[0].attempt_count >= access.max_daily_attempts) {
        return res.status(429).json({
          success: false,
          message: 'Daily biometric authentication limit exceeded'
        });
      }

      req.biometricAccess = access;
      next();
    } catch (error) {
      logger.error('Biometric permission check error:', error);
      return res.status(500).json({
        success: false,
        message: 'Biometric permission check failed'
      });
    }
  };
};

// Check if user is locked out due to failed attempts
const checkBiometricLockout = async (req, res, next) => {
  try {
    const { user_id, device_id } = req.body;

    if (!user_id) {
      return next();
    }

    const lockout = await query(
      `SELECT is_locked, lockout_until, failure_count
       FROM biometric_failed_attempts
       WHERE user_id = ?
         ${device_id ? 'AND device_id = ?' : ''}
       ORDER BY last_attempt_time DESC
       LIMIT 1`,
      device_id ? [user_id, device_id] : [user_id]
    );

    if (lockout.length > 0 && lockout[0].is_locked) {
      const lockoutUntil = new Date(lockout[0].lockout_until);
      const now = new Date();

      if (lockoutUntil > now) {
        const minutesRemaining = Math.ceil((lockoutUntil - now) / 60000);

        return res.status(403).json({
          success: false,
          message: `Account locked due to multiple failed attempts. Try again in ${minutesRemaining} minutes.`,
          lockout_until: lockout[0].lockout_until,
          failure_count: lockout[0].failure_count
        });
      } else {
        // Lockout period expired, remove lockout
        await query(
          'UPDATE biometric_failed_attempts SET is_locked = FALSE WHERE user_id = ?',
          [user_id]
        );
      }
    }

    next();
  } catch (error) {
    logger.error('Biometric lockout check error:', error);
    next(error);
  }
};

// Log biometric activity
const logBiometricActivity = (activity_type) => {
  return async (req, res, next) => {
    try {
      const userId = req.user?.id;
      const staffId = req.user?.staff_id;
      const ip_address = req.ip;

      // Log after response is sent
      res.on('finish', async () => {
        try {
          await query(
            `INSERT INTO audit_logs (user_id, action, table_name, ip_address, user_agent)
             VALUES (?, ?, 'biometric_activity', ?, ?)`,
            [userId, `biometric_${activity_type}`, ip_address, req.get('user-agent')]
          );
        } catch (err) {
          logger.error('Error logging biometric activity:', err);
        }
      });

      next();
    } catch (error) {
      logger.error('Biometric activity logging error:', error);
      next(error);
    }
  };
};

module.exports = {
  verifyBiometricAuth,
  requireBiometric,
  checkBiometricPermission,
  checkBiometricLockout,
  logBiometricActivity
};
