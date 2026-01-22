const { query } = require('../config/database');
const { success, error } = require('../utils/response');
const { getCurrentDate, getMonthRange } = require('../utils/dateHelper');

const markAttendance = async (req, res, next) => {
  try {
    const { staff_id, attendance_date, check_in, check_out, status, overtime_hours, late_minutes } = req.body;

    const result = await query(
      `INSERT INTO attendance (staff_id, attendance_date, check_in, check_out, status, overtime_hours, late_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
       check_in = VALUES(check_in), check_out = VALUES(check_out), status = VALUES(status),
       overtime_hours = VALUES(overtime_hours), late_minutes = VALUES(late_minutes)`,
      [staff_id, attendance_date, check_in, check_out, status, overtime_hours, late_minutes]
    );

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
      `SELECT a.*, s.employee_code, s.first_name, s.last_name
       FROM attendance a
       JOIN staff s ON a.staff_id = s.id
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
         staff_id,
         s.employee_code,
         s.first_name,
         s.last_name,
         COUNT(*) as total_days,
         SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_days,
         SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_days,
         SUM(CASE WHEN status = 'half_day' THEN 1 ELSE 0 END) as half_days,
         SUM(CASE WHEN status = 'on_leave' THEN 1 ELSE 0 END) as leave_days,
         SUM(overtime_hours) as total_overtime_hours,
         SUM(late_minutes) as total_late_minutes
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
