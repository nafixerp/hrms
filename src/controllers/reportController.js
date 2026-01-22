const { query } = require('../config/database');
const { success } = require('../utils/response');

const getDashboardStats = async (req, res, next) => {
  try {
    const stats = {
      staff: await query(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN is_active = TRUE THEN 1 ELSE 0 END) as active
        FROM staff
      `),
      payroll: await query(`
        SELECT
          SUM(net_salary) as total_payroll,
          COUNT(*) as payroll_count
        FROM payroll
        WHERE month = MONTH(CURDATE()) AND year = YEAR(CURDATE())
      `),
      incentives: await query(`
        SELECT
          SUM(total_incentive) as total_incentives,
          COUNT(*) as incentive_count
        FROM incentive_calculations
        WHERE calculation_period_month = MONTH(CURDATE())
          AND calculation_period_year = YEAR(CURDATE())
          AND status = 'approved'
      `),
      sales: await query(`
        SELECT
          SUM(sale_value) as total_sales,
          COUNT(*) as transaction_count
        FROM sales_transactions
        WHERE MONTH(transaction_date) = MONTH(CURDATE())
          AND YEAR(transaction_date) = YEAR(CURDATE())
      `)
    };

    return success(res, stats, 'Dashboard statistics retrieved successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { getDashboardStats };
