const { query } = require('../config/database');
const { success, error } = require('../utils/response');

const getAllBranches = async (req, res, next) => {
  try {
    const branches = await query('SELECT * FROM branches WHERE is_active = TRUE ORDER BY branch_name');
    return success(res, branches, 'Branches retrieved successfully');
  } catch (err) {
    next(err);
  }
};

const createBranch = async (req, res, next) => {
  try {
    const result = await query('INSERT INTO branches SET ?', [req.body]);
    return success(res, { id: result.insertId }, 'Branch created successfully', 201);
  } catch (err) {
    next(err);
  }
};

const updateBranch = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await query('UPDATE branches SET ? WHERE id = ?', [req.body, id]);
    if (result.affectedRows === 0) return error(res, 'Branch not found', 404);
    return success(res, null, 'Branch updated successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { getAllBranches, createBranch, updateBranch };
