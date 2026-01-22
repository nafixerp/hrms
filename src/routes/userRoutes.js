const express = require('express');
const userController = require('../controllers/userController');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.get('/', authorize('admin'), userController.getAllUsers);
router.put('/:id', authorize('admin'), userController.updateUser);

module.exports = router;
