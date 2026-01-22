const mysql = require('mysql2/promise');
const config = require('./config');
const logger = require('../utils/logger');

// Create connection pool
const pool = mysql.createPool(config.database);

// Test database connection
const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    logger.info('Database connection test successful');
    connection.release();
    return true;
  } catch (error) {
    logger.error('Database connection test failed:', error);
    throw error;
  }
};

// Execute query helper
const query = async (sql, params = []) => {
  try {
    const [results] = await pool.execute(sql, params);
    return results;
  } catch (error) {
    logger.error('Database query error:', { sql, params, error: error.message });
    throw error;
  }
};

// Execute transaction helper
const transaction = async (callback) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    logger.error('Transaction error:', error);
    throw error;
  } finally {
    connection.release();
  }
};

// Get connection from pool
const getConnection = async () => {
  try {
    return await pool.getConnection();
  } catch (error) {
    logger.error('Failed to get database connection:', error);
    throw error;
  }
};

module.exports = {
  pool,
  query,
  transaction,
  getConnection,
  testConnection
};
