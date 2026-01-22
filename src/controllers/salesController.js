const { query } = require('../config/database');
const { success, error } = require('../utils/response');

const createSale = async (req, res, next) => {
  try {
    const result = await query('INSERT INTO sales_transactions SET ?', [req.body]);
    return success(res, { id: result.insertId }, 'Sale transaction created successfully', 201);
  } catch (err) {
    next(err);
  }
};

const getSales = async (req, res, next) => {
  try {
    const { staff_id, department_id, product_category_id, from_date, to_date } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (staff_id) {
      whereClause += ' AND st.staff_id = ?';
      params.push(staff_id);
    }

    if (department_id) {
      whereClause += ' AND st.department_id = ?';
      params.push(department_id);
    }

    if (product_category_id) {
      whereClause += ' AND st.product_category_id = ?';
      params.push(product_category_id);
    }

    if (from_date && to_date) {
      whereClause += ' AND st.transaction_date BETWEEN ? AND ?';
      params.push(from_date, to_date);
    }

    const sales = await query(
      `SELECT st.*, s.employee_code, s.first_name, s.last_name,
              d.department_name, pc.category_name
       FROM sales_transactions st
       JOIN staff s ON st.staff_id = s.id
       LEFT JOIN departments d ON st.department_id = d.id
       JOIN product_categories pc ON st.product_category_id = pc.id
       ${whereClause}
       ORDER BY st.transaction_date DESC`,
      params
    );

    return success(res, sales, 'Sales transactions retrieved successfully');
  } catch (err) {
    next(err);
  }
};

const getSalesSummary = async (req, res, next) => {
  try {
    const { staff_id, month, year } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (staff_id) {
      whereClause += ' AND staff_id = ?';
      params.push(staff_id);
    }

    if (month && year) {
      whereClause += ' AND MONTH(transaction_date) = ? AND YEAR(transaction_date) = ?';
      params.push(month, year);
    }

    const summary = await query(
      `SELECT
         staff_id,
         product_category_id,
         SUM(sale_value) as total_sales,
         SUM(quantity) as total_quantity,
         SUM(weight_grams) as total_weight,
         COUNT(*) as transaction_count
       FROM sales_transactions
       ${whereClause}
       GROUP BY staff_id, product_category_id`,
      params
    );

    return success(res, summary, 'Sales summary retrieved successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { createSale, getSales, getSalesSummary };
