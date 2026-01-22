const express = require('express');
const attendanceController = require('../controllers/attendanceController');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.post('/', authorize('admin', 'manager'), attendanceController.markAttendance);
router.get('/', attendanceController.getAttendance);
router.get('/summary', attendanceController.getAttendanceSummary);

module.exports = router;
