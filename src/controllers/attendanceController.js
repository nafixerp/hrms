const { query } = require('../config/database');
const { success, error } = require('../utils/response');
const { getCurrentDate, getMonthRange } = require('../utils/dateHelper');
const logger = require('../utils/logger');

const markAttendance = async (req, res, next) => {
  try {
    const {
      staff_id,
      attendance_date,
      check_in,
      check_out,
      status = 'present',
      overtime_hours = 0,
      late_minutes = 0,
      remarks,
      // Biometric fields
      verified_by_biometric = false,
      biometric_device_id,
      biometric_auth_log_id,
      biometric_match_score
    } = req.body;

    // Calculate working hours
    let working_hours = 0;
    if (check_in && check_out) {
      const checkInTime = new Date(`2000-01-01 ${check_in}`);
      const checkOutTime = new Date(`2000-01-01 ${check_out}`);
      working_hours = (checkOutTime - checkInTime) / (1000 * 60 * 60); // Convert to hours
    }

    const result = await query(
      `INSERT INTO attendance (
         staff_id, attendance_date, check_in, check_out, status, working_hours,
         overtime_hours, late_minutes, remarks,
         verified_by_biometric, biometric_device_id, biometric_auth_log_id, biometric_match_score
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         check_in = VALUES(check_in),
         check_out = VALUES(check_out),
         status = VALUES(status),
         working_hours = VALUES(working_hours),
         overtime_hours = VALUES(overtime_hours),
         late_minutes = VALUES(late_minutes),
         remarks = VALUES(remarks),
         verified_by_biometric = VALUES(verified_by_biometric),
         biometric_device_id = VALUES(biometric_device_id),
         biometric_auth_log_id = VALUES(biometric_auth_log_id),
         biometric_match_score = VALUES(biometric_match_score)`,
      [
        staff_id, attendance_date, check_in, check_out, status, working_hours,
        overtime_hours, late_minutes, remarks,
        verified_by_biometric, biometric_device_id, biometric_auth_log_id, biometric_match_score
      ]
    );

    logger.info(`Attendance marked: Staff ${staff_id}, Date: ${attendance_date}, Biometric: ${verified_by_biometric}`);

    return success(res, { id: result.insertId }, 'Attendance marked successfully', 201);
  } catch (err) {
    next(err);
  }
};

const getAttendance = async (req, res, next) => {
  try {
    const { staff_id, month, year, from_date, to_date } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (staff_id) {
      whereClause += ' AND a.staff_id = ?';
      params.push(staff_id);
    }

    if (month && year) {
      const { firstDay, lastDay } = getMonthRange(month, year);
      whereClause += ' AND a.attendance_date BETWEEN ? AND ?';
      params.push(firstDay, lastDay);
    } else if (from_date && to_date) {
      whereClause += ' AND a.attendance_date BETWEEN ? AND ?';
      params.push(from_date, to_date);
    }

    const attendance = await query(
      `SELECT a.*,
              s.employee_code, s.first_name, s.last_name,
              CONCAT(s.first_name, ' ', s.last_name) as staff_name,
              d.department_name,
              bd.device_name as biometric_device_name, bd.device_code as biometric_device_code
       FROM attendance a
       JOIN staff s ON a.staff_id = s.id
       LEFT JOIN departments d ON s.department_id = d.id
       LEFT JOIN biometric_devices bd ON a.biometric_device_id = bd.id
       ${whereClause}
       ORDER BY a.attendance_date DESC, s.employee_code`,
      params
    );

    return success(res, attendance, 'Attendance retrieved successfully');
  } catch (err) {
    next(err);
  }
};

const getAttendanceSummary = async (req, res, next) => {
  try {
    const { staff_id, month, year } = req.query;

    if (!month || !year) {
      return error(res, 'Month and year are required', 400);
    }

    const { firstDay, lastDay } = getMonthRange(month, year);

    const summary = await query(
      `SELECT
         a.staff_id,
         s.employee_code,
         s.first_name,
         s.last_name,
         COUNT(*) as total_days,
         SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_days,
         SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_days,
         SUM(CASE WHEN a.status = 'half_day' THEN 1 ELSE 0 END) as half_days,
         SUM(CASE WHEN a.status = 'on_leave' THEN 1 ELSE 0 END) as leave_days,
         SUM(a.overtime_hours) as total_overtime_hours,
         SUM(a.late_minutes) as total_late_minutes,
         AVG(a.working_hours) as avg_working_hours,
         SUM(CASE WHEN a.verified_by_biometric = TRUE THEN 1 ELSE 0 END) as biometric_verified_days,
         ROUND((SUM(CASE WHEN a.verified_by_biometric = TRUE THEN 1 ELSE 0 END) / COUNT(*)) * 100, 2) as biometric_usage_percentage
       FROM attendance a
       JOIN staff s ON a.staff_id = s.id
       WHERE a.attendance_date BETWEEN ? AND ?
       ${staff_id ? 'AND a.staff_id = ?' : ''}
       GROUP BY a.staff_id, s.employee_code, s.first_name, s.last_name`,
      staff_id ? [firstDay, lastDay, staff_id] : [firstDay, lastDay]
    );

    return success(res, summary, 'Attendance summary retrieved successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { markAttendance, getAttendance, getAttendanceSummary };
