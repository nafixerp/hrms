const { query } = require('../config/database');
const { success, error } = require('../utils/response');

const getSalaryPackages = async (req, res, next) => {
  try {
    const { staff_id } = req.query;
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (staff_id) {
      whereClause += ' AND sp.staff_id = ?';
      params.push(staff_id);
    }

    const packages = await query(
      `SELECT sp.*, s.employee_code, s.first_name, s.last_name
       FROM salary_packages sp
       JOIN staff s ON sp.staff_id = s.id
       ${whereClause}
       ORDER BY sp.effective_from DESC`,
      params
    );

    return success(res, packages, 'Salary packages retrieved successfully');
  } catch (err) {
    next(err);
  }
};

const createSalaryPackage = async (req, res, next) => {
  try {
    const { staff_id } = req.body;

    // Set previous packages as not current
    await query(
      'UPDATE salary_packages SET is_current = FALSE WHERE staff_id = ?',
      [staff_id]
    );

    const result = await query('INSERT INTO salary_packages SET ?', [req.body]);
    return success(res, { id: result.insertId }, 'Salary package created successfully', 201);
  } catch (err) {
    next(err);
  }
};

module.exports = { getSalaryPackages, createSalaryPackage };
