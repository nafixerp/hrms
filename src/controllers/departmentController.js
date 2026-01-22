const { query } = require('../config/database');
const { success, error } = require('../utils/response');

const getAllDepartments = async (req, res, next) => {
  try {
    const departments = await query(
      `SELECT d.*, b.branch_name, b.location
       FROM departments d
       LEFT JOIN branches b ON d.branch_id = b.id
       WHERE d.is_active = TRUE
       ORDER BY d.department_name`
    );
    return success(res, departments, 'Departments retrieved successfully');
  } catch (err) {
    next(err);
  }
};

const createDepartment = async (req, res, next) => {
  try {
    const result = await query('INSERT INTO departments SET ?', [req.body]);
    return success(res, { id: result.insertId }, 'Department created successfully', 201);
  } catch (err) {
    next(err);
  }
};

const updateDepartment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await query('UPDATE departments SET ? WHERE id = ?', [req.body, id]);
    if (result.affectedRows === 0) return error(res, 'Department not found', 404);
    return success(res, null, 'Department updated successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { getAllDepartments, createDepartment, updateDepartment };
