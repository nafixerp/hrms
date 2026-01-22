const { query, transaction } = require('../config/database');
const { success, error, paginated } = require('../utils/response');
const logger = require('../utils/logger');
const crypto = require('crypto');

// Encryption key for biometric templates (should be in env variables)
const ENCRYPTION_KEY = process.env.BIOMETRIC_ENCRYPTION_KEY || 'change-this-to-a-secure-32-byte-key!!';
const ENCRYPTION_ALGORITHM = 'aes-256-cbc';

// Helper function to encrypt biometric template
const encryptTemplate = (template) => {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ENCRYPTION_ALGORITHM, Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(JSON.stringify(template));
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
};

// Helper function to decrypt biometric template
const decryptTemplate = (encryptedData) => {
  const parts = encryptedData.split(':');
  const iv = Buffer.from(parts[0], 'hex');
  const encryptedText = Buffer.from(parts[1], 'hex');
  const decipher = crypto.createDecipheriv(ENCRYPTION_ALGORITHM, Buffer.from(ENCRYPTION_KEY), iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return JSON.parse(decrypted.toString());
};

// ============================================
// DEVICE MANAGEMENT
// ============================================

// Get all biometric devices
const getDevices = async (req, res, next) => {
  try {
    const { branch_id, department_id, device_type, is_active } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (branch_id) {
      whereClause += ' AND bd.branch_id = ?';
      params.push(branch_id);
    }

    if (department_id) {
      whereClause += ' AND bd.department_id = ?';
      params.push(department_id);
    }

    if (device_type) {
      whereClause += ' AND bd.device_type = ?';
      params.push(device_type);
    }

    if (is_active !== undefined) {
      whereClause += ' AND bd.is_active = ?';
      params.push(is_active === 'true' ? 1 : 0);
    }

    const devices = await query(
      `SELECT bd.*, b.branch_name, d.department_name
       FROM biometric_devices bd
       LEFT JOIN branches b ON bd.branch_id = b.id
       LEFT JOIN departments d ON bd.department_id = d.id
       ${whereClause}
       ORDER BY bd.device_name`,
      params
    );

    return success(res, devices, 'Biometric devices retrieved successfully');
  } catch (err) {
    next(err);
  }
};

// Register new biometric device
const registerDevice = async (req, res, next) => {
  try {
    const deviceData = req.body;

    const result = await query(
      'INSERT INTO biometric_devices SET ?',
      [deviceData]
    );

    logger.info(`Biometric device registered: ${deviceData.device_code}`);

    return success(res, { id: result.insertId }, 'Biometric device registered successfully', 201);
  } catch (err) {
    next(err);
  }
};

// Update device status
const updateDevice = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    delete updateData.id;
    delete updateData.created_at;

    const result = await query(
      'UPDATE biometric_devices SET ? WHERE id = ?',
      [updateData, id]
    );

    if (result.affectedRows === 0) {
      return error(res, 'Device not found', 404);
    }

    logger.info(`Biometric device updated: ID ${id}`);

    return success(res, null, 'Device updated successfully');
  } catch (err) {
    next(err);
  }
};

// ============================================
// BIOMETRIC ENROLLMENT
// ============================================

// Enroll biometric for a user
const enrollBiometric = async (req, res, next) => {
  try {
    const {
      user_id,
      staff_id,
      biometric_type,
      template_data, // The actual biometric template from the device
      finger_position,
      iris_eye,
      palm_hand,
      quality_score,
      device_id,
      template_format,
      template_version,
      is_primary,
      face_image_path
    } = req.body;

    // Check minimum quality score
    const minQuality = await query(
      "SELECT setting_value FROM biometric_security_settings WHERE setting_key = 'min_enrollment_quality'"
    );
    const minQualityScore = parseInt(minQuality[0]?.setting_value || 70);

    if (quality_score < minQualityScore) {
      return error(res, `Biometric quality too low. Minimum required: ${minQualityScore}, Got: ${quality_score}`, 400);
    }

    // Encrypt the template data
    const encryptedTemplate = encryptTemplate(template_data);

    await transaction(async (connection) => {
      // If this is set as primary, unset other primary enrollments of same type
      if (is_primary) {
        await connection.execute(
          `UPDATE biometric_enrollments
           SET is_primary = FALSE
           WHERE user_id = ? AND biometric_type = ?`,
          [user_id, biometric_type]
        );
      }

      // Insert enrollment based on biometric type
      let enrollmentData = {
        user_id,
        staff_id,
        biometric_type,
        template_format,
        template_version,
        device_id,
        is_primary: is_primary || false,
        is_active: true
      };

      switch (biometric_type) {
        case 'fingerprint':
          enrollmentData.fingerprint_template = Buffer.from(encryptedTemplate);
          enrollmentData.finger_position = finger_position;
          enrollmentData.fingerprint_quality = quality_score;
          break;

        case 'face_recognition':
          enrollmentData.face_template = Buffer.from(encryptedTemplate);
          enrollmentData.face_quality = quality_score;
          enrollmentData.face_image_path = face_image_path;
          break;

        case 'iris_scan':
          enrollmentData.iris_template = Buffer.from(encryptedTemplate);
          enrollmentData.iris_eye = iris_eye;
          enrollmentData.iris_quality = quality_score;
          break;

        case 'palm_vein':
          enrollmentData.palm_vein_template = Buffer.from(encryptedTemplate);
          enrollmentData.palm_hand = palm_hand;
          enrollmentData.palm_quality = quality_score;
          break;
      }

      const [enrollResult] = await connection.execute(
        'INSERT INTO biometric_enrollments SET ?',
        [enrollmentData]
      );

      // Update user table
      await connection.execute(
        `UPDATE users
         SET biometric_enabled = TRUE,
             biometric_primary_type = ?,
             biometric_enrolled_at = NOW()
         WHERE id = ?`,
        [biometric_type, user_id]
      );

      // Create default access control if doesn't exist
      const [accessControl] = await connection.execute(
        'SELECT id FROM biometric_access_control WHERE user_id = ?',
        [user_id]
      );

      if (accessControl.length === 0) {
        await connection.execute(
          `INSERT INTO biometric_access_control
           (user_id, staff_id, access_level, can_login_with_biometric, can_mark_attendance, effective_from)
           VALUES (?, ?, 'attendance_only', TRUE, TRUE, CURDATE())`,
          [user_id, staff_id]
        );
      }

      return enrollResult.insertId;
    });

    logger.info(`Biometric enrolled: User ${user_id}, Type: ${biometric_type}`);

    return success(res, null, 'Biometric enrolled successfully', 201);
  } catch (err) {
    next(err);
  }
};

// Get user's biometric enrollments
const getUserEnrollments = async (req, res, next) => {
  try {
    const { user_id } = req.params;

    const enrollments = await query(
      `SELECT be.id, be.biometric_type, be.finger_position, be.iris_eye, be.palm_hand,
              be.fingerprint_quality, be.face_quality, be.iris_quality, be.palm_quality,
              be.is_primary, be.is_active, be.enrollment_date, be.expiry_date,
              bd.device_name, bd.device_code
       FROM biometric_enrollments be
       LEFT JOIN biometric_devices bd ON be.device_id = bd.id
       WHERE be.user_id = ?
       ORDER BY be.biometric_type, be.is_primary DESC, be.enrollment_date DESC`,
      [user_id]
    );

    return success(res, enrollments, 'Biometric enrollments retrieved successfully');
  } catch (err) {
    next(err);
  }
};

// Delete/deactivate biometric enrollment
const deleteEnrollment = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      'UPDATE biometric_enrollments SET is_active = FALSE WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return error(res, 'Enrollment not found', 404);
    }

    logger.info(`Biometric enrollment deactivated: ID ${id}`);

    return success(res, null, 'Biometric enrollment deactivated successfully');
  } catch (err) {
    next(err);
  }
};

// ============================================
// BIOMETRIC AUTHENTICATION
// ============================================

// Authenticate user with biometric
const authenticateBiometric = async (req, res, next) => {
  try {
    const {
      template_data, // Template captured from device
      biometric_type,
      device_id,
      finger_position, // Optional: for fingerprint
      auth_type = 'login' // login, attendance_checkin, attendance_checkout, verification
    } = req.body;

    const ip_address = req.ip;

    // Get minimum match score from settings
    const minMatchSettings = await query(
      "SELECT setting_value FROM biometric_security_settings WHERE setting_key = 'min_match_score'"
    );
    const minMatchScore = parseFloat(minMatchSettings[0]?.setting_value || 85);

    // Get all active enrollments for this biometric type
    let enrollmentQuery = `
      SELECT be.*, u.id as user_id, u.username, u.role, u.is_active,
             s.id as staff_id, s.employee_code,
             CONCAT(s.first_name, ' ', s.last_name) as staff_name
      FROM biometric_enrollments be
      JOIN users u ON be.user_id = u.id
      JOIN staff s ON be.staff_id = s.id
      WHERE be.biometric_type = ?
        AND be.is_active = TRUE
        AND u.is_active = TRUE
        AND u.biometric_enabled = TRUE
    `;

    const params = [biometric_type];

    if (finger_position) {
      enrollmentQuery += ' AND be.finger_position = ?';
      params.push(finger_position);
    }

    const enrollments = await query(enrollmentQuery, params);

    if (enrollments.length === 0) {
      // Log failed attempt
      await query(
        `CALL sp_record_biometric_attempt(NULL, NULL, ?, ?, ?, 'template_not_found', 0, ?)`,
        [device_id, biometric_type, auth_type, ip_address]
      );

      return error(res, 'No matching biometric template found', 404);
    }

    // Simulate biometric matching (in production, use actual biometric SDK)
    let bestMatch = null;
    let highestScore = 0;

    for (const enrollment of enrollments) {
      // Check if user is locked out
      const [lockoutCheck] = await query(
        `SELECT is_locked, lockout_until
         FROM biometric_failed_attempts
         WHERE user_id = ? AND device_id = ?
         AND is_locked = TRUE
         AND lockout_until > NOW()`,
        [enrollment.user_id, device_id]
      );

      if (lockoutCheck.length > 0) {
        return error(res, `Account locked until ${lockoutCheck[0].lockout_until}. Too many failed attempts.`, 403);
      }

      // Get stored template
      let storedTemplate;
      switch (biometric_type) {
        case 'fingerprint':
          storedTemplate = enrollment.fingerprint_template;
          break;
        case 'face_recognition':
          storedTemplate = enrollment.face_template;
          break;
        case 'iris_scan':
          storedTemplate = enrollment.iris_template;
          break;
        case 'palm_vein':
          storedTemplate = enrollment.palm_vein_template;
          break;
      }

      if (!storedTemplate) continue;

      // Decrypt and match (this is simplified - use actual biometric SDK in production)
      try {
        const decryptedTemplate = decryptTemplate(storedTemplate.toString());

        // Simulate matching score (in production, use biometric matching algorithm)
        // This is a placeholder - real implementation would use vendor SDK
        const matchScore = simulateBiometricMatch(template_data, decryptedTemplate);

        if (matchScore > highestScore) {
          highestScore = matchScore;
          bestMatch = enrollment;
        }
      } catch (err) {
        logger.error(`Error matching template for user ${enrollment.user_id}:`, err);
      }
    }

    // Check if match score meets threshold
    if (highestScore >= minMatchScore && bestMatch) {
      // Authentication successful
      const authLogResult = await query(
        `INSERT INTO biometric_auth_logs
         (user_id, staff_id, biometric_enrollment_id, device_id, biometric_type,
          auth_type, auth_status, match_score, ip_address)
         VALUES (?, ?, ?, ?, ?, ?, 'success', ?, ?)`,
        [
          bestMatch.user_id,
          bestMatch.staff_id,
          bestMatch.id,
          device_id,
          biometric_type,
          auth_type,
          highestScore,
          ip_address
        ]
      );

      // Reset failed attempts
      await query(
        'DELETE FROM biometric_failed_attempts WHERE user_id = ? AND device_id = ?',
        [bestMatch.user_id, device_id]
      );

      logger.info(`Biometric authentication successful: User ${bestMatch.username}, Score: ${highestScore}`);

      return success(res, {
        authenticated: true,
        user: {
          id: bestMatch.user_id,
          username: bestMatch.username,
          role: bestMatch.role,
          staff_id: bestMatch.staff_id,
          employee_code: bestMatch.employee_code,
          staff_name: bestMatch.staff_name
        },
        match_score: highestScore,
        auth_log_id: authLogResult.insertId,
        biometric_type
      }, 'Biometric authentication successful');
    } else {
      // Authentication failed
      const failedUserId = bestMatch ? bestMatch.user_id : null;
      const failedStaffId = bestMatch ? bestMatch.staff_id : null;

      await query(
        `CALL sp_record_biometric_attempt(?, ?, ?, ?, ?, 'failed', ?, ?)`,
        [failedUserId, failedStaffId, device_id, biometric_type, auth_type, highestScore, ip_address]
      );

      logger.warn(`Biometric authentication failed: Score ${highestScore} below threshold ${minMatchScore}`);

      return error(res, `Biometric authentication failed. Match score: ${highestScore.toFixed(2)}%, Required: ${minMatchScore}%`, 401);
    }
  } catch (err) {
    next(err);
  }
};

// Simulate biometric matching (placeholder - use actual SDK in production)
const simulateBiometricMatch = (template1, template2) => {
  // This is a simplified simulation
  // In production, use vendor-specific biometric matching algorithms

  // For demo purposes, generate a random score between 70-100
  // In real implementation, this would compare actual biometric features
  return Math.random() * 30 + 70; // Returns 70-100
};

// ============================================
// ACCESS CONTROL
// ============================================

// Get user's biometric access control settings
const getAccessControl = async (req, res, next) => {
  try {
    const { user_id } = req.params;

    const accessControl = await query(
      `SELECT bac.*, s.employee_code,
              CONCAT(s.first_name, ' ', s.last_name) as staff_name
       FROM biometric_access_control bac
       JOIN staff s ON bac.staff_id = s.id
       WHERE bac.user_id = ?`,
      [user_id]
    );

    if (accessControl.length === 0) {
      return error(res, 'Access control not found', 404);
    }

    return success(res, accessControl[0], 'Access control retrieved successfully');
  } catch (err) {
    next(err);
  }
};

// Update biometric access control
const updateAccessControl = async (req, res, next) => {
  try {
    const { user_id } = req.params;
    const updateData = req.body;

    delete updateData.user_id;
    delete updateData.staff_id;
    delete updateData.created_at;

    const result = await query(
      'UPDATE biometric_access_control SET ? WHERE user_id = ?',
      [updateData, user_id]
    );

    if (result.affectedRows === 0) {
      return error(res, 'Access control not found', 404);
    }

    logger.info(`Biometric access control updated for user ${user_id}`);

    return success(res, null, 'Access control updated successfully');
  } catch (err) {
    next(err);
  }
};

// ============================================
// REPORTING & STATISTICS
// ============================================

// Get biometric authentication logs
const getAuthLogs = async (req, res, next) => {
  try {
    const { user_id, staff_id, device_id, auth_type, auth_status, from_date, to_date, limit = 100 } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (user_id) {
      whereClause += ' AND bal.user_id = ?';
      params.push(user_id);
    }

    if (staff_id) {
      whereClause += ' AND bal.staff_id = ?';
      params.push(staff_id);
    }

    if (device_id) {
      whereClause += ' AND bal.device_id = ?';
      params.push(device_id);
    }

    if (auth_type) {
      whereClause += ' AND bal.auth_type = ?';
      params.push(auth_type);
    }

    if (auth_status) {
      whereClause += ' AND bal.auth_status = ?';
      params.push(auth_status);
    }

    if (from_date) {
      whereClause += ' AND DATE(bal.auth_timestamp) >= ?';
      params.push(from_date);
    }

    if (to_date) {
      whereClause += ' AND DATE(bal.auth_timestamp) <= ?';
      params.push(to_date);
    }

    params.push(parseInt(limit));

    const logs = await query(
      `SELECT bal.*, u.username, s.employee_code,
              CONCAT(s.first_name, ' ', s.last_name) as staff_name,
              bd.device_name, bd.device_code
       FROM biometric_auth_logs bal
       LEFT JOIN users u ON bal.user_id = u.id
       LEFT JOIN staff s ON bal.staff_id = s.id
       LEFT JOIN biometric_devices bd ON bal.device_id = bd.id
       ${whereClause}
       ORDER BY bal.auth_timestamp DESC
       LIMIT ?`,
      params
    );

    return success(res, logs, 'Authentication logs retrieved successfully');
  } catch (err) {
    next(err);
  }
};

// Get biometric enrollment statistics
const getEnrollmentStats = async (req, res, next) => {
  try {
    const stats = await query(`
      SELECT * FROM v_biometric_enrollment_status
      ORDER BY total_enrollments DESC
    `);

    const summary = await query(`
      SELECT
        COUNT(DISTINCT user_id) as total_users_enrolled,
        COUNT(*) as total_enrollments,
        SUM(CASE WHEN biometric_type = 'fingerprint' THEN 1 ELSE 0 END) as fingerprint_enrollments,
        SUM(CASE WHEN biometric_type = 'face_recognition' THEN 1 ELSE 0 END) as face_enrollments,
        SUM(CASE WHEN biometric_type = 'iris_scan' THEN 1 ELSE 0 END) as iris_enrollments,
        SUM(CASE WHEN biometric_type = 'palm_vein' THEN 1 ELSE 0 END) as palm_enrollments
      FROM biometric_enrollments
      WHERE is_active = TRUE
    `);

    return success(res, {
      summary: summary[0],
      detailed_stats: stats
    }, 'Enrollment statistics retrieved successfully');
  } catch (err) {
    next(err);
  }
};

// Get device statistics
const getDeviceStats = async (req, res, next) => {
  try {
    const stats = await query('SELECT * FROM v_biometric_device_stats ORDER BY total_authentications DESC');

    return success(res, stats, 'Device statistics retrieved successfully');
  } catch (err) {
    next(err);
  }
};

// Get authentication statistics
const getAuthStats = async (req, res, next) => {
  try {
    const { from_date, to_date } = req.query;

    let whereClause = '';
    const params = [];

    if (from_date && to_date) {
      whereClause = 'WHERE auth_date BETWEEN ? AND ?';
      params.push(from_date, to_date);
    }

    const stats = await query(
      `SELECT * FROM v_biometric_auth_stats ${whereClause} ORDER BY auth_date DESC`,
      params
    );

    return success(res, stats, 'Authentication statistics retrieved successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  // Device management
  getDevices,
  registerDevice,
  updateDevice,

  // Enrollment
  enrollBiometric,
  getUserEnrollments,
  deleteEnrollment,

  // Authentication
  authenticateBiometric,

  // Access control
  getAccessControl,
  updateAccessControl,

  // Reporting
  getAuthLogs,
  getEnrollmentStats,
  getDeviceStats,
  getAuthStats
};
