const { query, transaction } = require('../config/database');
const { success, error, paginated } = require('../utils/response');
const logger = require('../utils/logger');
const { getMonthRange } = require('../utils/dateHelper');

// Get all incentive schemes
const getSchemes = async (req, res, next) => {
  try {
    const { is_active, scheme_type, product_category_id } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (is_active !== undefined) {
      whereClause += ' AND is.is_active = ?';
      params.push(is_active === 'true' ? 1 : 0);
    }

    if (scheme_type) {
      whereClause += ' AND is.scheme_type = ?';
      params.push(scheme_type);
    }

    if (product_category_id) {
      whereClause += ' AND is.product_category_id = ?';
      params.push(product_category_id);
    }

    const schemes = await query(
      `SELECT is.*, pc.category_name, pc.category_code
       FROM incentive_schemes is
       LEFT JOIN product_categories pc ON is.product_category_id = pc.id
       ${whereClause}
       ORDER BY is.created_at DESC`,
      params
    );

    return success(res, schemes, 'Incentive schemes retrieved successfully');
  } catch (err) {
    next(err);
  }
};

// Create incentive scheme
const createScheme = async (req, res, next) => {
  try {
    const schemeData = req.body;

    const result = await query(
      `INSERT INTO incentive_schemes SET ?`,
      [schemeData]
    );

    logger.info(`New incentive scheme created: ${schemeData.scheme_code}`);

    return success(res, { id: result.insertId }, 'Incentive scheme created successfully', 201);
  } catch (err) {
    next(err);
  }
};

// Calculate incentives for a staff member for a given period
const calculateStaffIncentive = async (staffId, month, year, schemeId) => {
  // Get scheme details
  const schemes = await query(
    'SELECT * FROM incentive_schemes WHERE id = ? AND is_active = TRUE',
    [schemeId]
  );

  if (schemes.length === 0) {
    throw new Error('Incentive scheme not found or inactive');
  }

  const scheme = schemes[0];
  const { firstDay, lastDay } = getMonthRange(month, year);

  // Get staff details and role
  const staff = await query(
    `SELECT s.*, u.role, d.department_name
     FROM staff s
     LEFT JOIN users u ON s.user_id = u.id
     LEFT JOIN departments d ON s.department_id = d.id
     WHERE s.id = ?`,
    [staffId]
  );

  if (staff.length === 0) {
    throw new Error('Staff not found');
  }

  const staffInfo = staff[0];
  const isManager = staffInfo.role === 'manager';
  const isSalesDepartment = staffInfo.department_name && staffInfo.department_name.toLowerCase().includes('sales');

  // Get sales transactions for the period
  const sales = await query(
    `SELECT SUM(sale_value) as total_sales,
            SUM(quantity) as total_quantity,
            SUM(weight_grams) as total_weight
     FROM sales_transactions
     WHERE staff_id = ?
       AND transaction_date BETWEEN ? AND ?
       ${scheme.product_category_id ? 'AND product_category_id = ?' : ''}`,
    scheme.product_category_id
      ? [staffId, firstDay, lastDay, scheme.product_category_id]
      : [staffId, firstDay, lastDay]
  );

  const salesData = sales[0];
  const totalSales = parseFloat(salesData.total_sales || 0);
  const totalQuantity = parseFloat(salesData.total_quantity || 0);
  const totalWeight = parseFloat(salesData.total_weight || 0);

  // Get attendance percentage for the month
  const attendance = await query(
    `SELECT
       COUNT(*) as total_days,
       SUM(CASE WHEN status IN ('present', 'half_day') THEN 1 ELSE 0 END) as present_days
     FROM attendance
     WHERE staff_id = ?
       AND attendance_date BETWEEN ? AND ?`,
    [staffId, firstDay, lastDay]
  );

  const attendanceData = attendance[0];
  const attendancePercentage = attendanceData.total_days > 0
    ? (attendanceData.present_days / attendanceData.total_days) * 100
    : 0;

  // Calculate incentive based on scheme type
  let individualIncentive = 0;
  let commonIncentive = 0;
  let managerIncentive = 0;

  switch (scheme.calculation_basis) {
    case 'per_piece':
      // Studex: 25/- per piece
      individualIncentive = totalQuantity * parseFloat(scheme.individual_rate || 0);
      break;

    case 'per_gram':
      // 3g Item: Individual per gram/3 Rs, Common 3Rs/gram
      individualIncentive = totalWeight * parseFloat(scheme.individual_rate || 0);
      commonIncentive = totalWeight * parseFloat(scheme.common_rate || 0);

      if (isManager) {
        managerIncentive = totalWeight * parseFloat(scheme.manager_rate || 0);
      }
      break;

    case 'percentage':
      // PIMS, 18K, Premium, Diamond, Urgent, Precious, Silver
      // Individual percentage, Manager percentage, Common percentage
      const individualPct = parseFloat(scheme.individual_percentage || 0) / 100;
      const managerPct = parseFloat(scheme.manager_percentage || 0) / 100;
      const commonPct = parseFloat(scheme.common_percentage || 0) / 100;

      individualIncentive = totalSales * individualPct;
      commonIncentive = totalSales * commonPct;

      if (isManager) {
        managerIncentive = totalSales * managerPct;
      }
      break;

    case 'target_based':
      // Gold: Target based (Daily): per gram/2
      // Divided between Sales Department and Other Departments
      const ratePerGram = parseFloat(scheme.individual_rate || 0);
      const baseIncentive = totalWeight * ratePerGram;

      // Apply department share
      if (isSalesDepartment) {
        const salesShare = parseFloat(scheme.sales_department_share || 100) / 100;
        individualIncentive = baseIncentive * salesShare;
      } else {
        const otherShare = parseFloat(scheme.other_department_share || 0) / 100;
        individualIncentive = baseIncentive * otherShare;
      }
      break;
  }

  // Apply attendance-based adjustment if needed
  const totalIncentive = individualIncentive + commonIncentive + managerIncentive;
  const adjustedIncentive = totalIncentive * (attendancePercentage / 100);

  return {
    staff_id: staffId,
    calculation_period_month: month,
    calculation_period_year: year,
    incentive_scheme_id: schemeId,
    total_sales_value: totalSales,
    total_quantity: totalQuantity,
    total_weight_grams: totalWeight,
    individual_incentive: individualIncentive,
    common_incentive: commonIncentive,
    manager_incentive: managerIncentive,
    attendance_percentage: attendancePercentage,
    adjusted_incentive: adjustedIncentive,
    status: 'calculated'
  };
};

// Calculate incentives for a month
const calculateMonthlyIncentives = async (req, res, next) => {
  try {
    const { month, year, staff_id, scheme_id } = req.body;

    if (!month || !year) {
      return error(res, 'Month and year are required', 400);
    }

    // Get all active schemes or specific scheme
    let schemes;
    if (scheme_id) {
      schemes = await query(
        'SELECT id FROM incentive_schemes WHERE id = ? AND is_active = TRUE',
        [scheme_id]
      );
    } else {
      schemes = await query(
        'SELECT id FROM incentive_schemes WHERE is_active = TRUE'
      );
    }

    // Get all active staff or specific staff
    let staffList;
    if (staff_id) {
      staffList = await query(
        'SELECT id FROM staff WHERE id = ? AND is_active = TRUE',
        [staff_id]
      );
    } else {
      staffList = await query(
        'SELECT id FROM staff WHERE is_active = TRUE'
      );
    }

    const calculations = [];

    // Calculate incentives for each staff and scheme combination
    for (const staff of staffList) {
      for (const scheme of schemes) {
        try {
          const calculation = await calculateStaffIncentive(
            staff.id,
            month,
            year,
            scheme.id
          );

          // Check if calculation already exists
          const existing = await query(
            `SELECT id FROM incentive_calculations
             WHERE staff_id = ? AND calculation_period_month = ?
               AND calculation_period_year = ? AND incentive_scheme_id = ?`,
            [staff.id, month, year, scheme.id]
          );

          if (existing.length > 0) {
            // Update existing calculation
            await query(
              `UPDATE incentive_calculations SET ? WHERE id = ?`,
              [calculation, existing[0].id]
            );
            calculations.push({ ...calculation, id: existing[0].id, action: 'updated' });
          } else {
            // Insert new calculation
            const result = await query(
              'INSERT INTO incentive_calculations SET ?',
              [calculation]
            );
            calculations.push({ ...calculation, id: result.insertId, action: 'created' });
          }
        } catch (err) {
          logger.error(`Error calculating incentive for staff ${staff.id}, scheme ${scheme.id}:`, err);
        }
      }
    }

    logger.info(`Incentives calculated for month ${month}/${year}: ${calculations.length} records`);

    return success(res, {
      month,
      year,
      total_calculations: calculations.length,
      calculations
    }, 'Incentives calculated successfully');
  } catch (err) {
    next(err);
  }
};

// Get incentive calculations
const getIncentiveCalculations = async (req, res, next) => {
  try {
    const { month, year, staff_id, status, scheme_type } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (month) {
      whereClause += ' AND ic.calculation_period_month = ?';
      params.push(month);
    }

    if (year) {
      whereClause += ' AND ic.calculation_period_year = ?';
      params.push(year);
    }

    if (staff_id) {
      whereClause += ' AND ic.staff_id = ?';
      params.push(staff_id);
    }

    if (status) {
      whereClause += ' AND ic.status = ?';
      params.push(status);
    }

    if (scheme_type) {
      whereClause += ' AND isc.scheme_type = ?';
      params.push(scheme_type);
    }

    const calculations = await query(
      `SELECT ic.*,
              s.employee_code, s.first_name, s.last_name,
              CONCAT(s.first_name, ' ', s.last_name) as staff_name,
              d.department_name,
              isc.scheme_name, isc.scheme_type, isc.scheme_code,
              pc.category_name
       FROM incentive_calculations ic
       JOIN staff s ON ic.staff_id = s.id
       LEFT JOIN departments d ON s.department_id = d.id
       JOIN incentive_schemes isc ON ic.incentive_scheme_id = isc.id
       LEFT JOIN product_categories pc ON isc.product_category_id = pc.id
       ${whereClause}
       ORDER BY ic.calculation_period_year DESC, ic.calculation_period_month DESC, ic.total_incentive DESC`,
      params
    );

    return success(res, calculations, 'Incentive calculations retrieved successfully');
  } catch (err) {
    next(err);
  }
};

// Approve incentive calculation
const approveIncentive = async (req, res, next) => {
  try {
    const { id } = req.params;
    const approvedBy = req.user.id;

    const result = await query(
      `UPDATE incentive_calculations
       SET status = 'approved', approved_by = ?, approved_date = CURDATE()
       WHERE id = ?`,
      [approvedBy, id]
    );

    if (result.affectedRows === 0) {
      return error(res, 'Incentive calculation not found', 404);
    }

    logger.info(`Incentive approved: ID ${id} by user ${approvedBy}`);

    return success(res, null, 'Incentive approved successfully');
  } catch (err) {
    next(err);
  }
};

// Get incentive summary for a staff
const getStaffIncentiveSummary = async (req, res, next) => {
  try {
    const { staff_id } = req.params;
    const { year } = req.query;

    let whereClause = 'WHERE staff_id = ?';
    const params = [staff_id];

    if (year) {
      whereClause += ' AND calculation_period_year = ?';
      params.push(year);
    }

    const summary = await query(
      `SELECT
         calculation_period_month as month,
         calculation_period_year as year,
         SUM(total_incentive) as total_incentive,
         SUM(adjusted_incentive) as total_adjusted_incentive,
         COUNT(*) as scheme_count
       FROM incentive_calculations
       ${whereClause}
       GROUP BY calculation_period_year, calculation_period_month
       ORDER BY calculation_period_year DESC, calculation_period_month DESC`,
      params
    );

    const details = await query(
      `SELECT ic.*, isc.scheme_name, isc.scheme_type
       FROM incentive_calculations ic
       JOIN incentive_schemes isc ON ic.incentive_scheme_id = isc.id
       ${whereClause}
       ORDER BY ic.calculation_period_year DESC, ic.calculation_period_month DESC`,
      params
    );

    return success(res, {
      summary,
      details
    }, 'Staff incentive summary retrieved successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSchemes,
  createScheme,
  calculateMonthlyIncentives,
  getIncentiveCalculations,
  approveIncentive,
  getStaffIncentiveSummary
};
