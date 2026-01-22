const express = require('express');
const { body } = require('express-validator');
const incentiveController = require('../controllers/incentiveController');
const { authenticateToken, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Validation schemas
const calculateIncentiveValidation = [
  body('month').isInt({ min: 1, max: 12 }).withMessage('Invalid month'),
  body('year').isInt({ min: 2020, max: 2100 }).withMessage('Invalid year')
];

const createSchemeValidation = [
  body('scheme_name').trim().notEmpty().withMessage('Scheme name is required'),
  body('scheme_code').trim().notEmpty().withMessage('Scheme code is required'),
  body('scheme_type').isIn(['studex', 'pims', '18k', 'premium', 'gold', 'diamond', '3g_item', 'urgent', 'precious', 'silver']).withMessage('Invalid scheme type'),
  body('calculation_basis').isIn(['per_piece', 'per_gram', 'percentage', 'target_based']).withMessage('Invalid calculation basis'),
  body('effective_from').isDate().withMessage('Invalid effective from date')
];

// Routes
router.get('/schemes', incentiveController.getSchemes);
router.post('/schemes', authorize('admin', 'manager'), validate(createSchemeValidation), incentiveController.createScheme);

router.post('/calculate', authorize('admin', 'manager'), validate(calculateIncentiveValidation), incentiveController.calculateMonthlyIncentives);
router.get('/calculations', incentiveController.getIncentiveCalculations);
router.put('/calculations/:id/approve', authorize('admin', 'manager'), incentiveController.approveIncentive);

router.get('/staff/:staff_id/summary', incentiveController.getStaffIncentiveSummary);

module.exports = router;
