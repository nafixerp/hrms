const express = require('express');
const branchController = require('../controllers/branchController');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.get('/', branchController.getAllBranches);
router.post('/', authorize('admin'), branchController.createBranch);
router.put('/:id', authorize('admin'), branchController.updateBranch);

module.exports = router;
