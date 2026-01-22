const express = require('express');
const leaveController = require('../controllers/leaveController');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.get('/types', leaveController.getLeaveTypes);
router.post('/apply', leaveController.applyLeave);
router.get('/applications', leaveController.getLeaveApplications);
router.put('/applications/:id', authorize('admin', 'manager'), leaveController.approveRejectLeave);
router.get('/balance', leaveController.getLeaveBalance);

module.exports = router;
