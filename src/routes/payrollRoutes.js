const express = require('express');
const payrollController = require('../controllers/payrollController');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.post('/generate', authorize('admin', 'manager'), payrollController.generatePayroll);
router.get('/', payrollController.getPayroll);
router.put('/:id/status', authorize('admin', 'manager'), payrollController.updatePayrollStatus);

module.exports = router;
