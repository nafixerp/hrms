const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query, transaction } = require('../config/database');
const config = require('../config/config');
const { success, error } = require('../utils/response');
const logger = require('../utils/logger');

// Register new user
const register = async (req, res, next) => {
  try {
    const { username, email, password, role = 'staff' } = req.body;

    // Check if user already exists
    const existingUsers = await query(
      'SELECT id FROM users WHERE email = ? OR username = ?',
      [email, username]
    );

    if (existingUsers.length > 0) {
      return error(res, 'User with this email or username already exists', 409);
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Insert user
    const result = await query(
      'INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [username, email, passwordHash, role]
    );

    logger.info(`New user registered: ${username}`);

    return success(res, {
      id: result.insertId,
      username,
      email,
      role
    }, 'User registered successfully', 201);
  } catch (err) {
    next(err);
  }
};

// Login
const login = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    // Find user
    const users = await query(
      'SELECT id, username, email, password_hash, role, is_active FROM users WHERE username = ? OR email = ?',
      [username, username]
    );

    if (users.length === 0) {
      return error(res, 'Invalid credentials', 401);
    }

    const user = users[0];

    // Check if user is active
    if (!user.is_active) {
      return error(res, 'Account is inactive', 401);
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      return error(res, 'Invalid credentials', 401);
    }

    // Generate tokens
    const accessToken = jwt.sign(
      { userId: user.id, role: user.role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    const refreshToken = jwt.sign(
      { userId: user.id },
      config.jwt.refreshSecret,
      { expiresIn: config.jwt.refreshExpiresIn }
    );

    logger.info(`User logged in: ${user.username}`);

    return success(res, {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      },
      accessToken,
      refreshToken
    }, 'Login successful');
  } catch (err) {
    next(err);
  }
};

// Refresh token
const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return error(res, 'Refresh token required', 400);
    }

    const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret);

    // Fetch user
    const users = await query(
      'SELECT id, username, email, role, is_active FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (users.length === 0 || !users[0].is_active) {
      return error(res, 'Invalid refresh token', 401);
    }

    const user = users[0];

    // Generate new access token
    const accessToken = jwt.sign(
      { userId: user.id, role: user.role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    return success(res, { accessToken }, 'Token refreshed successfully');
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return error(res, 'Refresh token expired', 401);
    }
    next(err);
  }
};

// Change password
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    // Get user with password
    const users = await query(
      'SELECT password_hash FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return error(res, 'User not found', 404);
    }

    // Verify current password
    const isValidPassword = await bcrypt.compare(currentPassword, users[0].password_hash);

    if (!isValidPassword) {
      return error(res, 'Current password is incorrect', 401);
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    // Update password
    await query(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [passwordHash, userId]
    );

    logger.info(`Password changed for user ID: ${userId}`);

    return success(res, null, 'Password changed successfully');
  } catch (err) {
    next(err);
  }
};

// Get current user profile
const getProfile = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const users = await query(
      `SELECT u.id, u.username, u.email, u.role, u.is_active, u.created_at,
              s.id as staff_id, s.employee_code, s.first_name, s.last_name,
              s.phone, s.designation, d.department_name, b.branch_name
       FROM users u
       LEFT JOIN staff s ON u.id = s.user_id
       LEFT JOIN departments d ON s.department_id = d.id
       LEFT JOIN branches b ON s.branch_id = b.id
       WHERE u.id = ?`,
      [userId]
    );

    if (users.length === 0) {
      return error(res, 'User not found', 404);
    }

    return success(res, users[0], 'Profile retrieved successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  login,
  refreshToken,
  changePassword,
  getProfile
};
