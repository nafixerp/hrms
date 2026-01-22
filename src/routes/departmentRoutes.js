const express = require('express');
const departmentController = require('../controllers/departmentController');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.get('/', departmentController.getAllDepartments);
router.post('/', authorize('admin'), departmentController.createDepartment);
router.put('/:id', authorize('admin'), departmentController.updateDepartment);

module.exports = router;
