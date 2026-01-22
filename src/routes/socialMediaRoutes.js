const express = require('express');
const socialMediaController = require('../controllers/socialMediaController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.post('/', socialMediaController.createPost);
router.get('/', socialMediaController.getPosts);

module.exports = router;
