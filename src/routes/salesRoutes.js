const express = require('express');
const salesController = require('../controllers/salesController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.post('/', salesController.createSale);
router.get('/', salesController.getSales);
router.get('/summary', salesController.getSalesSummary);

module.exports = router;
