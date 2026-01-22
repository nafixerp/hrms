const { query } = require('../config/database');
const { success, error } = require('../utils/response');
const { getMonthRange } = require('../utils/dateHelper');

const generatePayroll = async (req, res, next) => {
  try {
    const { month, year, staff_id } = req.body;

    if (!month || !year) {
      return error(res, 'Month and year are required', 400);
    }

    const { firstDay, lastDay } = getMonthRange(month, year);

    // Get staff list
    let staffList;
    if (staff_id) {
      staffList = await query('SELECT id FROM staff WHERE id = ? AND is_active = TRUE', [staff_id]);
    } else {
      staffList = await query('SELECT id FROM staff WHERE is_active = TRUE');
    }

    const payrollRecords = [];

    for (const staff of staffList) {
      // Get current salary package
      const salaryPackage = await query(
        'SELECT * FROM salary_packages WHERE staff_id = ? AND is_current = TRUE',
        [staff.id]
      );

      if (salaryPackage.length === 0) continue;

      const pkg = salaryPackage[0];

      // Get attendance summary
      const attendance = await query(
        `SELECT
           COUNT(*) as total_working_days,
           SUM(CASE WHEN status IN ('present', 'half_day') THEN 1 ELSE 0 END) as present_days,
           SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_days,
           SUM(CASE WHEN status = 'half_day' THEN 1 ELSE 0 END) as half_days,
           SUM(CASE WHEN status = 'on_leave' THEN 1 ELSE 0 END) as leave_days,
           SUM(overtime_hours) as overtime_hours,
           SUM(late_minutes) as late_minutes
         FROM attendance
         WHERE staff_id = ? AND attendance_date BETWEEN ? AND ?`,
        [staff.id, firstDay, lastDay]
      );

      const att = attendance[0];

      // Get incentives
      const incentives = await query(
        `SELECT SUM(adjusted_incentive) as total_incentives
         FROM incentive_calculations
         WHERE staff_id = ? AND calculation_period_month = ? AND calculation_period_year = ?
           AND status IN ('approved', 'paid')`,
        [staff.id, month, year]
      );

      const totalIncentives = parseFloat(incentives[0].total_incentives || 0);

      // Calculate payroll
      const basicSalary = parseFloat(pkg.basic_salary);
      const allowances = parseFloat(pkg.hra || 0) + parseFloat(pkg.conveyance || 0) +
                        parseFloat(pkg.medical_allowance || 0) + parseFloat(pkg.special_allowance || 0);
      const grossSalary = basicSalary + allowances;

      // Calculate deductions
      const deductions = parseFloat(pkg.pf_employee || 0) + parseFloat(pkg.esi || 0) +
                        parseFloat(pkg.professional_tax || 0) + parseFloat(pkg.tds || 0);

      // Late deduction (example: 100 per late minute beyond threshold)
      const lateDeduction = Math.max(0, (att.late_minutes - 30)) * 2; // 2 Rs per minute after 30 min

      // Overtime calculation (example: 100 per hour)
      const overtimeAmount = att.overtime_hours * 100;

      const netSalary = grossSalary - deductions - lateDeduction + overtimeAmount + totalIncentives;

      // Check if payroll already exists
      const existing = await query(
        'SELECT id FROM payroll WHERE staff_id = ? AND month = ? AND year = ?',
        [staff.id, month, year]
      );

      const payrollData = {
        staff_id: staff.id,
        salary_package_id: pkg.id,
        month,
        year,
        total_working_days: att.total_working_days || 0,
        present_days: att.present_days || 0,
        absent_days: att.absent_days || 0,
        half_days: att.half_days || 0,
        leave_days: att.leave_days || 0,
        overtime_hours: att.overtime_hours || 0,
        late_deduction: lateDeduction,
        overtime_amount: overtimeAmount,
        basic_salary: basicSalary,
        allowances,
        gross_salary: grossSalary,
        deductions: deductions + lateDeduction,
        incentives: totalIncentives,
        net_salary: netSalary,
        payment_status: 'pending'
      };

      if (existing.length > 0) {
        await query('UPDATE payroll SET ? WHERE id = ?', [payrollData, existing[0].id]);
        payrollRecords.push({ ...payrollData, id: existing[0].id, action: 'updated' });
      } else {
        const result = await query('INSERT INTO payroll SET ?', [payrollData]);
        payrollRecords.push({ ...payrollData, id: result.insertId, action: 'created' });
      }
    }

    return success(res, {
      month,
      year,
      total_records: payrollRecords.length,
      records: payrollRecords
    }, 'Payroll generated successfully');
  } catch (err) {
    next(err);
  }
};

const getPayroll = async (req, res, next) => {
  try {
    const { month, year, staff_id, payment_status } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (month) {
      whereClause += ' AND p.month = ?';
      params.push(month);
    }

    if (year) {
      whereClause += ' AND p.year = ?';
      params.push(year);
    }

    if (staff_id) {
      whereClause += ' AND p.staff_id = ?';
      params.push(staff_id);
    }

    if (payment_status) {
      whereClause += ' AND p.payment_status = ?';
      params.push(payment_status);
    }

    const payroll = await query(
      `SELECT p.*, s.employee_code, s.first_name, s.last_name,
              CONCAT(s.first_name, ' ', s.last_name) as staff_name,
              d.department_name, b.branch_name
       FROM payroll p
       JOIN staff s ON p.staff_id = s.id
       LEFT JOIN departments d ON s.department_id = d.id
       LEFT JOIN branches b ON s.branch_id = b.id
       ${whereClause}
       ORDER BY p.year DESC, p.month DESC, s.employee_code`,
      params
    );

    return success(res, payroll, 'Payroll retrieved successfully');
  } catch (err) {
    next(err);
  }
};

const updatePayrollStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { payment_status, payment_date, payment_mode } = req.body;

    const result = await query(
      'UPDATE payroll SET payment_status = ?, payment_date = ?, payment_mode = ? WHERE id = ?',
      [payment_status, payment_date, payment_mode, id]
    );

    if (result.affectedRows === 0) {
      return error(res, 'Payroll record not found', 404);
    }

    return success(res, null, 'Payroll status updated successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { generatePayroll, getPayroll, updatePayrollStatus };
