const { query } = require('../config/database');
const { success, error } = require('../utils/response');

const getAllUsers = async (req, res, next) => {
  try {
    const { role, is_active } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (role) {
      whereClause += ' AND role = ?';
      params.push(role);
    }

    if (is_active !== undefined) {
      whereClause += ' AND is_active = ?';
      params.push(is_active === 'true' ? 1 : 0);
    }

    const users = await query(
      `SELECT id, username, email, role, is_active, created_at
       FROM users
       ${whereClause}
       ORDER BY created_at DESC`,
      params
    );

    return success(res, users, 'Users retrieved successfully');
  } catch (err) {
    next(err);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, is_active } = req.body;

    const updates = {};
    if (role) updates.role = role;
    if (is_active !== undefined) updates.is_active = is_active;

    const result = await query('UPDATE users SET ? WHERE id = ?', [updates, id]);

    if (result.affectedRows === 0) {
      return error(res, 'User not found', 404);
    }

    return success(res, null, 'User updated successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { getAllUsers, updateUser };
