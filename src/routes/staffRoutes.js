const express = require('express');
const { body } = require('express-validator');
const staffController = require('../controllers/staffController');
const { authenticateToken, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Validation schemas
const createStaffValidation = [
  body('employee_code').trim().notEmpty().withMessage('Employee code is required'),
  body('first_name').trim().notEmpty().withMessage('First name is required'),
  body('last_name').trim().notEmpty().withMessage('Last name is required'),
  body('email').optional().isEmail().withMessage('Invalid email address'),
  body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  body('joining_date').isDate().withMessage('Invalid joining date'),
  body('designation').trim().notEmpty().withMessage('Designation is required'),
  body('employment_type').optional().isIn(['permanent', 'contract', 'temporary']).withMessage('Invalid employment type'),
  body('gender').optional().isIn(['male', 'female', 'other']).withMessage('Invalid gender')
];

const updateStaffValidation = [
  body('employee_code').optional().trim().notEmpty(),
  body('first_name').optional().trim().notEmpty(),
  body('last_name').optional().trim().notEmpty(),
  body('email').optional().isEmail(),
  body('phone').optional().isMobilePhone()
];

// Routes
router.get('/', staffController.getAllStaff);
router.get('/stats', authorize('admin', 'manager'), staffController.getStaffStats);
router.get('/:id', staffController.getStaffById);
router.post('/', authorize('admin', 'manager'), validate(createStaffValidation), staffController.createStaff);
router.put('/:id', authorize('admin', 'manager'), validate(updateStaffValidation), staffController.updateStaff);
router.delete('/:id', authorize('admin'), staffController.deleteStaff);

module.exports = router;
