const { query, transaction } = require('../config/database');
const { success, error } = require('../utils/response');
const { getDaysDifference } = require('../utils/dateHelper');

const getLeaveTypes = async (req, res, next) => {
  try {
    const leaveTypes = await query('SELECT * FROM leave_types WHERE is_active = TRUE');
    return success(res, leaveTypes, 'Leave types retrieved successfully');
  } catch (err) {
    next(err);
  }
};

const applyLeave = async (req, res, next) => {
  try {
    const { staff_id, leave_type_id, from_date, to_date, reason } = req.body;

    const totalDays = getDaysDifference(from_date, to_date);

    // Check leave balance
    const balance = await query(
      `SELECT balance FROM leave_balance
       WHERE staff_id = ? AND leave_type_id = ? AND year = YEAR(CURDATE())`,
      [staff_id, leave_type_id]
    );

    if (balance.length === 0 || balance[0].balance < totalDays) {
      return error(res, 'Insufficient leave balance', 400);
    }

    const result = await query(
      `INSERT INTO leave_applications (staff_id, leave_type_id, from_date, to_date, total_days, reason)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [staff_id, leave_type_id, from_date, to_date, totalDays, reason]
    );

    return success(res, { id: result.insertId }, 'Leave application submitted successfully', 201);
  } catch (err) {
    next(err);
  }
};

const getLeaveApplications = async (req, res, next) => {
  try {
    const { staff_id, status } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (staff_id) {
      whereClause += ' AND la.staff_id = ?';
      params.push(staff_id);
    }

    if (status) {
      whereClause += ' AND la.status = ?';
      params.push(status);
    }

    const applications = await query(
      `SELECT la.*, s.employee_code, s.first_name, s.last_name,
              lt.leave_type_name, lt.is_paid,
              approver.username as approved_by_name
       FROM leave_applications la
       JOIN staff s ON la.staff_id = s.id
       JOIN leave_types lt ON la.leave_type_id = lt.id
       LEFT JOIN users approver ON la.approved_by = approver.id
       ${whereClause}
       ORDER BY la.application_date DESC`,
      params
    );

    return success(res, applications, 'Leave applications retrieved successfully');
  } catch (err) {
    next(err);
  }
};

const approveRejectLeave = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, rejection_reason } = req.body;
    const approvedBy = req.user.id;

    if (!['approved', 'rejected'].includes(status)) {
      return error(res, 'Invalid status', 400);
    }

    const result = await transaction(async (connection) => {
      // Update leave application
      await connection.execute(
        `UPDATE leave_applications
         SET status = ?, approved_by = ?, approved_date = CURDATE(), rejection_reason = ?
         WHERE id = ?`,
        [status, approvedBy, rejection_reason, id]
      );

      // If approved, update leave balance
      if (status === 'approved') {
        const [application] = await connection.execute(
          'SELECT staff_id, leave_type_id, total_days FROM leave_applications WHERE id = ?',
          [id]
        );

        if (application.length > 0) {
          const app = application[0];
          await connection.execute(
            `UPDATE leave_balance
             SET taken = taken + ?
             WHERE staff_id = ? AND leave_type_id = ? AND year = YEAR(CURDATE())`,
            [app.total_days, app.staff_id, app.leave_type_id]
          );
        }
      }

      return { success: true };
    });

    return success(res, null, `Leave ${status} successfully`);
  } catch (err) {
    next(err);
  }
};

const getLeaveBalance = async (req, res, next) => {
  try {
    const { staff_id, year } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (staff_id) {
      whereClause += ' AND lb.staff_id = ?';
      params.push(staff_id);
    }

    if (year) {
      whereClause += ' AND lb.year = ?';
      params.push(year);
    } else {
      whereClause += ' AND lb.year = YEAR(CURDATE())';
    }

    const balance = await query(
      `SELECT lb.*, s.employee_code, s.first_name, s.last_name,
              lt.leave_type_name, lt.is_paid
       FROM leave_balance lb
       JOIN staff s ON lb.staff_id = s.id
       JOIN leave_types lt ON lb.leave_type_id = lt.id
       ${whereClause}
       ORDER BY s.employee_code, lt.leave_type_name`,
      params
    );

    return success(res, balance, 'Leave balance retrieved successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getLeaveTypes,
  applyLeave,
  getLeaveApplications,
  approveRejectLeave,
  getLeaveBalance
};
