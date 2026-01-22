const express = require('express');
const salaryController = require('../controllers/salaryController');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.get('/packages', salaryController.getSalaryPackages);
router.post('/packages', authorize('admin', 'manager'), salaryController.createSalaryPackage);

module.exports = router;
