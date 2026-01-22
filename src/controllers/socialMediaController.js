const { query } = require('../config/database');
const { success, error } = require('../utils/response');

const createPost = async (req, res, next) => {
  try {
    const posted_by = req.user.id;
    const postData = { ...req.body, posted_by };

    const result = await query('INSERT INTO social_media_posts SET ?', [postData]);
    return success(res, { id: result.insertId }, 'Social media post created successfully', 201);
  } catch (err) {
    next(err);
  }
};

const getPosts = async (req, res, next) => {
  try {
    const { status, platform } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (status) {
      whereClause += ' AND smp.status = ?';
      params.push(status);
    }

    if (platform) {
      whereClause += ' AND smp.platform = ?';
      params.push(platform);
    }

    const posts = await query(
      `SELECT smp.*, u.username as posted_by_name
       FROM social_media_posts smp
       JOIN users u ON smp.posted_by = u.id
       ${whereClause}
       ORDER BY smp.created_at DESC`,
      params
    );

    return success(res, posts, 'Social media posts retrieved successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { createPost, getPosts };
