const { query, transaction } = require('../config/database');
const { success, error, paginated } = require('../utils/response');
const logger = require('../utils/logger');
const config = require('../config/config');
const bcrypt = require('bcryptjs');

// Get all staff with pagination
const getAllStaff = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = Math.min(
      parseInt(req.query.pageSize) || config.pagination.defaultPageSize,
      config.pagination.maxPageSize
    );
    const offset = (page - 1) * pageSize;

    const { department_id, branch_id, is_active, search } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (department_id) {
      whereClause += ' AND s.department_id = ?';
      params.push(department_id);
    }

    if (branch_id) {
      whereClause += ' AND s.branch_id = ?';
      params.push(branch_id);
    }

    if (is_active !== undefined) {
      whereClause += ' AND s.is_active = ?';
      params.push(is_active === 'true' ? 1 : 0);
    }

    if (search) {
      whereClause += ' AND (s.first_name LIKE ? OR s.last_name LIKE ? OR s.employee_code LIKE ? OR s.email LIKE ?)';
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM staff s ${whereClause}`;
    const countResult = await query(countQuery, params);
    const total = countResult[0].total;

    // Get paginated results
    const dataQuery = `
      SELECT s.*,
             CONCAT(s.first_name, ' ', s.last_name) as full_name,
             d.department_name, d.department_code,
             b.branch_name, b.branch_code, b.location,
             u.username, u.email as user_email, u.role,
             sp.gross_salary, sp.net_salary
      FROM staff s
      LEFT JOIN departments d ON s.department_id = d.id
      LEFT JOIN branches b ON s.branch_id = b.id
      LEFT JOIN users u ON s.user_id = u.id
      LEFT JOIN salary_packages sp ON s.id = sp.staff_id AND sp.is_current = TRUE
      ${whereClause}
      ORDER BY s.created_at DESC
      LIMIT ? OFFSET ?
    `;
    params.push(pageSize, offset);

    const staff = await query(dataQuery, params);

    return paginated(res, staff, page, pageSize, total, 'Staff retrieved successfully');
  } catch (err) {
    next(err);
  }
};

// Get single staff by ID
const getStaffById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const staff = await query(
      `SELECT s.*,
             CONCAT(s.first_name, ' ', s.last_name) as full_name,
             d.department_name, d.department_code,
             b.branch_name, b.branch_code, b.location,
             u.username, u.email as user_email, u.role, u.is_active as user_active,
             sp.id as salary_package_id, sp.basic_salary, sp.hra, sp.conveyance,
             sp.medical_allowance, sp.special_allowance, sp.gross_salary, sp.net_salary
      FROM staff s
      LEFT JOIN departments d ON s.department_id = d.id
      LEFT JOIN branches b ON s.branch_id = b.id
      LEFT JOIN users u ON s.user_id = u.id
      LEFT JOIN salary_packages sp ON s.id = sp.staff_id AND sp.is_current = TRUE
      WHERE s.id = ?`,
      [id]
    );

    if (staff.length === 0) {
      return error(res, 'Staff not found', 404);
    }

    return success(res, staff[0], 'Staff retrieved successfully');
  } catch (err) {
    next(err);
  }
};

// Create new staff
const createStaff = async (req, res, next) => {
  try {
    const {
      employee_code,
      first_name,
      last_name,
      date_of_birth,
      gender,
      phone,
      alternate_phone,
      email,
      address,
      city,
      state,
      pincode,
      department_id,
      branch_id,
      designation,
      joining_date,
      employment_type,
      // User account creation
      username,
      password,
      role = 'staff'
    } = req.body;

    const result = await transaction(async (connection) => {
      // Create user account if username and password provided
      let userId = null;
      if (username && password) {
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const [userResult] = await connection.execute(
          'INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
          [username, email, passwordHash, role]
        );

        userId = userResult.insertId;
      }

      // Create staff record
      const [staffResult] = await connection.execute(
        `INSERT INTO staff (
          user_id, employee_code, first_name, last_name, date_of_birth, gender,
          phone, alternate_phone, email, address, city, state, pincode,
          department_id, branch_id, designation, joining_date, employment_type
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId, employee_code, first_name, last_name, date_of_birth, gender,
          phone, alternate_phone, email, address, city, state, pincode,
          department_id, branch_id, designation, joining_date, employment_type
        ]
      );

      return {
        staffId: staffResult.insertId,
        userId
      };
    });

    logger.info(`New staff created: ${employee_code}`);

    return success(res, result, 'Staff created successfully', 201);
  } catch (err) {
    next(err);
  }
};

// Update staff
const updateStaff = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Remove fields that shouldn't be updated directly
    delete updateData.id;
    delete updateData.user_id;
    delete updateData.created_at;
    delete updateData.updated_at;

    // Build update query
    const fields = Object.keys(updateData);
    const values = Object.values(updateData);

    if (fields.length === 0) {
      return error(res, 'No fields to update', 400);
    }

    const setClause = fields.map(field => `${field} = ?`).join(', ');
    values.push(id);

    const result = await query(
      `UPDATE staff SET ${setClause} WHERE id = ?`,
      values
    );

    if (result.affectedRows === 0) {
      return error(res, 'Staff not found', 404);
    }

    logger.info(`Staff updated: ID ${id}`);

    return success(res, { id }, 'Staff updated successfully');
  } catch (err) {
    next(err);
  }
};

// Delete staff (soft delete)
const deleteStaff = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      'UPDATE staff SET is_active = FALSE WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return error(res, 'Staff not found', 404);
    }

    logger.info(`Staff deactivated: ID ${id}`);

    return success(res, null, 'Staff deactivated successfully');
  } catch (err) {
    next(err);
  }
};

// Get staff statistics
const getStaffStats = async (req, res, next) => {
  try {
    const stats = await query(`
      SELECT
        COUNT(*) as total_staff,
        SUM(CASE WHEN is_active = TRUE THEN 1 ELSE 0 END) as active_staff,
        SUM(CASE WHEN is_active = FALSE THEN 1 ELSE 0 END) as inactive_staff,
        SUM(CASE WHEN employment_type = 'permanent' THEN 1 ELSE 0 END) as permanent_staff,
        SUM(CASE WHEN employment_type = 'contract' THEN 1 ELSE 0 END) as contract_staff,
        SUM(CASE WHEN employment_type = 'temporary' THEN 1 ELSE 0 END) as temporary_staff
      FROM staff
    `);

    const departmentStats = await query(`
      SELECT d.department_name, COUNT(s.id) as staff_count
      FROM departments d
      LEFT JOIN staff s ON d.id = s.department_id AND s.is_active = TRUE
      GROUP BY d.id, d.department_name
      ORDER BY staff_count DESC
    `);

    const branchStats = await query(`
      SELECT b.branch_name, b.location, COUNT(s.id) as staff_count
      FROM branches b
      LEFT JOIN staff s ON b.id = s.branch_id AND s.is_active = TRUE
      GROUP BY b.id, b.branch_name, b.location
      ORDER BY staff_count DESC
    `);

    return success(res, {
      overall: stats[0],
      byDepartment: departmentStats,
      byBranch: branchStats
    }, 'Staff statistics retrieved successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllStaff,
  getStaffById,
  createStaff,
  updateStaff,
  deleteStaff,
  getStaffStats
};
