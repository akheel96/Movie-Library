const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'movie-library-secret-key-2024';
const OMDB_API_KEY = process.env.OMDB_API_KEY || 'trilogy';

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ===================== Auth Middleware =====================
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }
  
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

const isAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};

// ===================== Helper Functions =====================

// Convert snake_case to camelCase for API responses
function toCamelCase(obj) {
  if (Array.isArray(obj)) {
    return obj.map(toCamelCase);
  }
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  const newObj = {};
  for (const key in obj) {
    const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
    newObj[camelKey] = toCamelCase(obj[key]);
  }
  return newObj;
}

// Add activity to feed
async function addActivity(userId, type, data) {
  try {
    await db.query(
      'INSERT INTO activity_feed (id, user_id, type, data) VALUES ($1, $2, $3, $4)',
      [uuidv4(), userId, type, JSON.stringify(data)]
    );
    // Keep only last 500 activities
    await db.query(`
      DELETE FROM activity_feed WHERE id IN (
        SELECT id FROM activity_feed ORDER BY created_at DESC OFFSET 500
      )
    `);
  } catch (err) {
    console.error('Error adding activity:', err.message);
  }
}

// ===================== Auth Routes =====================

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    
    // Check if user exists
    const existing = await db.query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [email.toLowerCase(), username]
    );
    
    if (existing.rows.length > 0) {
      return res.status(400).json({ message: 'User already exists' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = uuidv4();
    
    await db.query(
      `INSERT INTO users (id, username, email, password, role) 
       VALUES ($1, $2, $3, $4, 'user')`,
      [userId, username, email.toLowerCase(), hashedPassword]
    );
    
    const token = jwt.sign(
      { id: userId, email: email.toLowerCase(), role: 'user' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: { id: userId, username, email: email.toLowerCase(), role: 'user' }
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password required' });
    }
    
    const result = await db.query(
      'SELECT * FROM users WHERE email = $1',
      [email.toLowerCase()]
    );
    
    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const user = result.rows[0];
    const isValid = await bcrypt.compare(password, user.password);
    
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        avatarUrl: user.avatar_url,
        displayName: user.display_name
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get current user
app.get('/api/user', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT id, username, email, role, avatar, avatar_url, cover_photo, display_name,
              settings, watchlist, watched, followers, following, 
              favorite_actors, favorite_directors, shelves, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const user = result.rows[0];
    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      avatar: user.avatar || 'default',
      avatarUrl: user.avatar_url,
      coverPhoto: user.cover_photo,
      displayName: user.display_name,
      settings: user.settings || {},
      watchlist: user.watchlist || [],
      watched: user.watched || [],
      followers: user.followers || [],
      following: user.following || [],
      favoriteActors: user.favorite_actors || [],
      favoriteDirectors: user.favorite_directors || [],
      shelves: user.shelves || [],
      createdAt: user.created_at
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== User Settings Routes =====================

app.put('/api/user/settings', authenticateToken, async (req, res) => {
  try {
    const { avatar, avatarUrl, coverPhoto, displayName, settings } = req.body;
    
    const updates = [];
    const values = [];
    let paramCount = 1;
    
    if (avatar !== undefined) {
      updates.push(`avatar = $${paramCount++}`);
      values.push(avatar);
    }
    if (avatarUrl !== undefined) {
      updates.push(`avatar_url = $${paramCount++}`);
      values.push(avatarUrl);
    }
    if (coverPhoto !== undefined) {
      updates.push(`cover_photo = $${paramCount++}`);
      values.push(coverPhoto);
    }
    if (displayName !== undefined) {
      updates.push(`display_name = $${paramCount++}`);
      values.push(displayName);
    }
    if (settings !== undefined) {
      updates.push(`settings = settings || $${paramCount++}::jsonb`);
      values.push(JSON.stringify(settings));
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ message: 'No updates provided' });
    }
    
    values.push(req.user.id);
    
    const result = await db.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramCount} 
       RETURNING avatar, avatar_url, cover_photo, display_name, settings`,
      values
    );
    
    const user = result.rows[0];
    res.json({
      message: 'Settings updated',
      avatar: user.avatar,
      avatarUrl: user.avatar_url,
      coverPhoto: user.cover_photo,
      displayName: user.display_name,
      settings: user.settings
    });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Change password
app.put('/api/user/password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new password are required' });
    }
    
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }
    
    const result = await db.query('SELECT password FROM users WHERE id = $1', [req.user.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const isValid = await bcrypt.compare(currentPassword, result.rows[0].password);
    if (!isValid) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }
    
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE users SET password = $1 WHERE id = $2', [hashedPassword, req.user.id]);
    
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete account
app.delete('/api/user/account', authenticateToken, async (req, res) => {
  try {
    const { password } = req.body;
    
    const result = await db.query('SELECT password FROM users WHERE id = $1', [req.user.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const isValid = await bcrypt.compare(password, result.rows[0].password);
    if (!isValid) {
      return res.status(401).json({ message: 'Incorrect password' });
    }
    
    // Remove user from followers/following lists of other users
    await db.query(`
      UPDATE users SET 
        followers = array_remove(followers, $1::uuid),
        following = array_remove(following, $1::uuid)
    `, [req.user.id]);
    
    // Delete user (cascades to reviews, activity, favorites)
    await db.query('DELETE FROM users WHERE id = $1', [req.user.id]);
    
    res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Export user data
app.get('/api/user/export', authenticateToken, async (req, res) => {
  try {
    const userResult = await db.query(
      `SELECT id, username, email, avatar, settings, watchlist, watched,
              favorite_actors, favorite_directors, shelves, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const user = userResult.rows[0];
    
    // Get user's reviews
    const reviewsResult = await db.query(
      `SELECT r.*, m.title as movie_title 
       FROM reviews r JOIN movies m ON r.movie_id = m.id 
       WHERE r.user_id = $1`,
      [req.user.id]
    );
    
    // Get watchlist movies
    const watchlistResult = await db.query(
      'SELECT id, title, year, poster FROM movies WHERE id = ANY($1)',
      [user.watchlist || []]
    );
    
    // Get watched movies
    const watchedResult = await db.query(
      'SELECT id, title, year, poster FROM movies WHERE id = ANY($1)',
      [user.watched || []]
    );
    
    // Get favorite movies
    const favoritesResult = await db.query(
      `SELECT m.id, m.title, m.year, m.poster 
       FROM favorite_movies fm JOIN movies m ON fm.movie_id = m.id 
       WHERE fm.user_id = $1`,
      [req.user.id]
    );
    
    res.json({
      exportDate: new Date().toISOString(),
      user: {
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        createdAt: user.created_at
      },
      reviews: reviewsResult.rows,
      watchlist: watchlistResult.rows,
      watched: watchedResult.rows,
      favoriteMovies: favoritesResult.rows,
      favoriteActors: user.favorite_actors || [],
      favoriteDirectors: user.favorite_directors || [],
      shelves: user.shelves || [],
      settings: user.settings || {}
    });
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Follow Routes =====================

app.post('/api/users/:userId/follow', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    
    if (userId === req.user.id) {
      return res.status(400).json({ message: 'Cannot follow yourself' });
    }
    
    // Check if target user exists and allows followers
    const targetResult = await db.query(
      'SELECT username, settings FROM users WHERE id = $1',
      [userId]
    );
    
    if (targetResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const targetUser = targetResult.rows[0];
    if (targetUser.settings?.allowFollowers === false) {
      return res.status(403).json({ message: 'This user does not accept followers' });
    }
    
    // Check if already following
    const checkResult = await db.query(
      'SELECT following FROM users WHERE id = $1',
      [req.user.id]
    );
    
    if ((checkResult.rows[0].following || []).includes(userId)) {
      return res.status(400).json({ message: 'Already following this user' });
    }
    
    // Add to following/followers
    await db.query(
      'UPDATE users SET following = array_append(following, $1::uuid) WHERE id = $2',
      [userId, req.user.id]
    );
    await db.query(
      'UPDATE users SET followers = array_append(followers, $1::uuid) WHERE id = $2',
      [req.user.id, userId]
    );
    
    // Add activity
    await addActivity(req.user.id, 'follow', {
      targetUserId: userId,
      targetUsername: targetUser.username
    });
    
    const countResult = await db.query(
      'SELECT array_length(following, 1) as count FROM users WHERE id = $1',
      [req.user.id]
    );
    
    res.json({
      message: 'Now following ' + targetUser.username,
      followingCount: countResult.rows[0].count || 0
    });
  } catch (error) {
    console.error('Follow error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/users/:userId/follow', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    
    await db.query(
      'UPDATE users SET following = array_remove(following, $1::uuid) WHERE id = $2',
      [userId, req.user.id]
    );
    await db.query(
      'UPDATE users SET followers = array_remove(followers, $1::uuid) WHERE id = $2',
      [req.user.id, userId]
    );
    
    const countResult = await db.query(
      'SELECT array_length(following, 1) as count FROM users WHERE id = $1',
      [req.user.id]
    );
    
    res.json({
      message: 'Unfollowed user',
      followingCount: countResult.rows[0].count || 0
    });
  } catch (error) {
    console.error('Unfollow error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/users/:userId/followers', async (req, res) => {
  try {
    const result = await db.query('SELECT followers FROM users WHERE id = $1', [req.params.userId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const followerIds = result.rows[0].followers || [];
    
    if (followerIds.length === 0) {
      return res.json([]);
    }
    
    const followersResult = await db.query(
      'SELECT id, username, avatar, avatar_url FROM users WHERE id = ANY($1)',
      [followerIds]
    );
    
    res.json(followersResult.rows.map(f => ({
      id: f.id,
      username: f.username,
      avatar: f.avatar,
      avatarUrl: f.avatar_url
    })));
  } catch (error) {
    console.error('Get followers error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/users/:userId/following', async (req, res) => {
  try {
    const result = await db.query('SELECT following FROM users WHERE id = $1', [req.params.userId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const followingIds = result.rows[0].following || [];
    
    if (followingIds.length === 0) {
      return res.json([]);
    }
    
    const followingResult = await db.query(
      'SELECT id, username, avatar, avatar_url FROM users WHERE id = ANY($1)',
      [followingIds]
    );
    
    res.json(followingResult.rows.map(f => ({
      id: f.id,
      username: f.username,
      avatar: f.avatar,
      avatarUrl: f.avatar_url
    })));
  } catch (error) {
    console.error('Get following error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Movie Sharing =====================

app.post('/api/share-movie', authenticateToken, async (req, res) => {
  try {
    const { movieId, targetUserId, message } = req.body;
    
    // Get movie
    const movieResult = await db.query(
      'SELECT id, title, poster FROM movies WHERE id = $1',
      [movieId]
    );
    
    if (movieResult.rows.length === 0) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    const movie = movieResult.rows[0];
    
    // Get sender info
    const senderResult = await db.query(
      'SELECT username FROM users WHERE id = $1',
      [req.user.id]
    );
    
    // Get receiver and add shared movie to their list
    const receiverResult = await db.query(
      'SELECT username, settings FROM users WHERE id = $1',
      [targetUserId]
    );
    
    if (receiverResult.rows.length === 0) {
      return res.status(404).json({ message: 'Target user not found' });
    }
    
    const receiver = receiverResult.rows[0];
    const sender = senderResult.rows[0];
    
    // Store shared movie in receiver's settings (using JSONB)
    const sharedMovie = {
      id: uuidv4(),
      movieId: movie.id,
      movieTitle: movie.title,
      moviePoster: movie.poster,
      senderId: req.user.id,
      senderUsername: sender.username,
      message: message || '',
      sharedAt: new Date().toISOString(),
      read: false
    };
    
    await db.query(`
      UPDATE users SET settings = jsonb_set(
        COALESCE(settings, '{}'),
        '{sharedMovies}',
        COALESCE(settings->'sharedMovies', '[]'::jsonb) || $1::jsonb
      ) WHERE id = $2
    `, [JSON.stringify(sharedMovie), targetUserId]);
    
    await addActivity(req.user.id, 'share', {
      targetUserId,
      targetUsername: receiver.username,
      movieId: movie.id,
      movieTitle: movie.title
    });
    
    res.json({ message: `Movie shared with ${receiver.username}` });
  } catch (error) {
    console.error('Share movie error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/user/shared-movies', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      "SELECT settings->'sharedMovies' as shared FROM users WHERE id = $1",
      [req.user.id]
    );
    
    res.json(result.rows[0]?.shared || []);
  } catch (error) {
    console.error('Get shared movies error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Search users
app.get('/api/users/search', authenticateToken, async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) {
      return res.json([]);
    }
    
    const result = await db.query(
      `SELECT id, username, avatar, avatar_url 
       FROM users 
       WHERE id != $1 AND username ILIKE $2 AND role != 'admin'
       LIMIT 10`,
      [req.user.id, `%${q}%`]
    );
    
    res.json(result.rows.map(u => ({
      id: u.id,
      username: u.username,
      avatar: u.avatar,
      avatarUrl: u.avatar_url
    })));
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Watchlist Routes =====================

app.get('/api/watchlist', authenticateToken, async (req, res) => {
  try {
    const userResult = await db.query('SELECT watchlist FROM users WHERE id = $1', [req.user.id]);
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const watchlistIds = userResult.rows[0].watchlist || [];
    
    if (watchlistIds.length === 0) {
      return res.json([]);
    }
    
    const result = await db.query(
      `SELECT m.*, COALESCE(AVG(r.rating), 0) as user_rating, COUNT(r.id) as review_count
       FROM movies m
       LEFT JOIN reviews r ON m.id = r.movie_id
       WHERE m.id = ANY($1)
       GROUP BY m.id`,
      [watchlistIds]
    );
    
    res.json(result.rows.map(m => ({
      id: m.id,
      title: m.title,
      year: m.year,
      genre: m.genre,
      language: m.language,
      director: m.director,
      cast: m.cast,
      rating: m.rating,
      imdbRating: m.imdb_rating,
      userRating: parseFloat(m.user_rating) || 0,
      reviewCount: parseInt(m.review_count) || 0,
      duration: m.duration,
      description: m.description,
      poster: m.poster,
      trailerUrl: m.trailer_url,
      streamingLinks: m.streaming_links
    })));
  } catch (error) {
    console.error('Get watchlist error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/watchlist/:movieId', authenticateToken, async (req, res) => {
  try {
    const { movieId } = req.params;
    
    // Check movie exists
    const movieResult = await db.query(
      'SELECT id, title, poster FROM movies WHERE id = $1',
      [movieId]
    );
    
    if (movieResult.rows.length === 0) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    const movie = movieResult.rows[0];
    
    // Check if already in watchlist
    const userResult = await db.query('SELECT watchlist FROM users WHERE id = $1', [req.user.id]);
    
    if ((userResult.rows[0].watchlist || []).includes(movieId)) {
      return res.status(400).json({ message: 'Movie already in watchlist' });
    }
    
    // Add to watchlist
    await db.query(
      'UPDATE users SET watchlist = array_append(watchlist, $1::uuid) WHERE id = $2',
      [movieId, req.user.id]
    );
    
    await addActivity(req.user.id, 'watchlist_add', {
      movieId: movie.id,
      movieTitle: movie.title,
      moviePoster: movie.poster
    });
    
    const result = await db.query('SELECT watchlist FROM users WHERE id = $1', [req.user.id]);
    
    res.json({
      message: 'Movie added to watchlist',
      watchlist: result.rows[0].watchlist
    });
  } catch (error) {
    console.error('Add to watchlist error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/watchlist/:movieId', authenticateToken, async (req, res) => {
  try {
    const { movieId } = req.params;
    
    await db.query(
      'UPDATE users SET watchlist = array_remove(watchlist, $1::uuid) WHERE id = $2',
      [movieId, req.user.id]
    );
    
    const result = await db.query('SELECT watchlist FROM users WHERE id = $1', [req.user.id]);
    
    res.json({
      message: 'Movie removed from watchlist',
      watchlist: result.rows[0].watchlist
    });
  } catch (error) {
    console.error('Remove from watchlist error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Watched Routes =====================

app.get('/api/watched', authenticateToken, async (req, res) => {
  try {
    const userResult = await db.query('SELECT watched FROM users WHERE id = $1', [req.user.id]);
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const watchedIds = userResult.rows[0].watched || [];
    
    if (watchedIds.length === 0) {
      return res.json([]);
    }
    
    const result = await db.query(
      `SELECT m.*, COALESCE(AVG(r.rating), 0) as user_rating, COUNT(r.id) as review_count
       FROM movies m
       LEFT JOIN reviews r ON m.id = r.movie_id
       WHERE m.id = ANY($1)
       GROUP BY m.id`,
      [watchedIds]
    );
    
    res.json(result.rows.map(m => ({
      id: m.id,
      title: m.title,
      year: m.year,
      genre: m.genre,
      language: m.language,
      director: m.director,
      cast: m.cast,
      rating: m.rating,
      imdbRating: m.imdb_rating,
      userRating: parseFloat(m.user_rating) || 0,
      reviewCount: parseInt(m.review_count) || 0,
      duration: m.duration,
      description: m.description,
      poster: m.poster,
      trailerUrl: m.trailer_url,
      streamingLinks: m.streaming_links
    })));
  } catch (error) {
    console.error('Get watched error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/watched/:movieId', authenticateToken, async (req, res) => {
  try {
    const { movieId } = req.params;
    
    const movieResult = await db.query(
      'SELECT id, title, poster FROM movies WHERE id = $1',
      [movieId]
    );
    
    if (movieResult.rows.length === 0) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    const movie = movieResult.rows[0];
    
    const userResult = await db.query('SELECT watched FROM users WHERE id = $1', [req.user.id]);
    
    if ((userResult.rows[0].watched || []).includes(movieId)) {
      return res.status(400).json({ message: 'Movie already marked as watched' });
    }
    
    await db.query(
      'UPDATE users SET watched = array_append(watched, $1::uuid) WHERE id = $2',
      [movieId, req.user.id]
    );
    
    await addActivity(req.user.id, 'watched', {
      movieId: movie.id,
      movieTitle: movie.title,
      moviePoster: movie.poster
    });
    
    const result = await db.query('SELECT watched FROM users WHERE id = $1', [req.user.id]);
    
    res.json({
      message: 'Movie marked as watched',
      watched: result.rows[0].watched
    });
  } catch (error) {
    console.error('Mark watched error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/watched/:movieId', authenticateToken, async (req, res) => {
  try {
    const { movieId } = req.params;
    
    await db.query(
      'UPDATE users SET watched = array_remove(watched, $1::uuid) WHERE id = $2',
      [movieId, req.user.id]
    );
    
    const result = await db.query('SELECT watched FROM users WHERE id = $1', [req.user.id]);
    
    res.json({
      message: 'Movie removed from watched',
      watched: result.rows[0].watched
    });
  } catch (error) {
    console.error('Remove watched error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Movie Routes =====================

app.get('/api/movies', async (req, res) => {
  try {
    const { search, genre, language, year, sortBy, minRating, maxRating } = req.query;
    
    let query = `
      SELECT m.*, COALESCE(AVG(r.rating), 0) as user_rating, COUNT(r.id) as review_count
      FROM movies m
      LEFT JOIN reviews r ON m.id = r.movie_id
    `;
    
    const conditions = [];
    const values = [];
    let paramCount = 1;
    
    if (search && search.length >= 2) {
      conditions.push(`(
        m.title ILIKE $${paramCount} OR 
        m.director ILIKE $${paramCount} OR 
        EXISTS (SELECT 1 FROM unnest(m."cast") c WHERE c ILIKE $${paramCount})
        ${search.length >= 3 ? `OR m.description ILIKE $${paramCount}` : ''}
      )`);
      values.push(`%${search}%`);
      paramCount++;
    }
    
    if (genre) {
      conditions.push(`$${paramCount} = ANY(m.genre)`);
      values.push(genre);
      paramCount++;
    }
    
    if (language) {
      conditions.push(`m.language ILIKE $${paramCount}`);
      values.push(language);
      paramCount++;
    }
    
    if (year) {
      conditions.push(`m.year = $${paramCount}`);
      values.push(parseInt(year));
      paramCount++;
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    
    query += ' GROUP BY m.id';
    
    // Sorting
    switch (sortBy) {
      case 'year':
        query += ' ORDER BY m.year DESC';
        break;
      case 'year_asc':
        query += ' ORDER BY m.year ASC';
        break;
      case 'rating':
        query += ' ORDER BY m.imdb_rating DESC NULLS LAST';
        break;
      case 'title':
        query += ' ORDER BY m.title ASC';
        break;
      case 'userRating':
        query += ' ORDER BY COALESCE(AVG(r.rating), 0) DESC';
        break;
      default:
        query += ' ORDER BY m.created_at DESC';
    }
    
    const result = await db.query(query, values);
    
    let movies = result.rows.map(m => ({
      id: m.id,
      title: m.title,
      year: m.year,
      genre: m.genre || [],
      language: m.language,
      director: m.director,
      cast: m.cast || [],
      rating: m.rating,
      imdbRating: m.imdb_rating,
      userRating: parseFloat(m.user_rating) || 0,
      reviewCount: parseInt(m.review_count) || 0,
      duration: m.duration,
      description: m.description,
      poster: m.poster,
      trailerUrl: m.trailer_url,
      streamingLinks: m.streaming_links || [],
      releaseDate: m.release_date,
      imdbId: m.imdb_id
    }));
    
    // Apply rating filters (on computed user_rating)
    if (minRating) {
      movies = movies.filter(m => m.userRating >= parseFloat(minRating));
    }
    if (maxRating) {
      movies = movies.filter(m => m.userRating <= parseFloat(maxRating));
    }
    
    res.json(movies);
  } catch (error) {
    console.error('Get movies error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/movies/:id', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT m.*, COALESCE(AVG(r.rating), 0) as user_rating, COUNT(r.id) as review_count
       FROM movies m
       LEFT JOIN reviews r ON m.id = r.movie_id
       WHERE m.id = $1
       GROUP BY m.id`,
      [req.params.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    const m = result.rows[0];
    
    // Get reviews with usernames
    const reviewsResult = await db.query(
      `SELECT r.*, u.username, u.avatar, u.avatar_url
       FROM reviews r
       JOIN users u ON r.user_id = u.id
       WHERE r.movie_id = $1
       ORDER BY r.created_at DESC`,
      [req.params.id]
    );
    
    res.json({
      id: m.id,
      title: m.title,
      year: m.year,
      genre: m.genre || [],
      language: m.language,
      director: m.director,
      cast: m.cast || [],
      rating: m.rating,
      imdbRating: m.imdb_rating,
      userRating: parseFloat(m.user_rating) || 0,
      reviewCount: parseInt(m.review_count) || 0,
      duration: m.duration,
      description: m.description,
      poster: m.poster,
      trailerUrl: m.trailer_url,
      streamingLinks: m.streaming_links || [],
      releaseDate: m.release_date,
      imdbId: m.imdb_id,
      reviews: reviewsResult.rows.map(r => ({
        id: r.id,
        userId: r.user_id,
        username: r.username,
        avatar: r.avatar,
        avatarUrl: r.avatar_url,
        rating: r.rating,
        review: r.review,
        likes: r.likes || [],
        createdAt: r.created_at
      }))
    });
  } catch (error) {
    console.error('Get movie error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Add movie (admin only)
app.post('/api/movies', authenticateToken, isAdmin, async (req, res) => {
  try {
    const {
      title, year, genre, language, director, cast, rating, imdbRating,
      duration, description, poster, trailerUrl, streamingLinks, releaseDate, imdbId
    } = req.body;
    
    if (!title || !year) {
      return res.status(400).json({ message: 'Title and year are required' });
    }
    
    const movieId = uuidv4();
    const genreArray = Array.isArray(genre) ? genre : (genre ? genre.split(',').map(g => g.trim()) : []);
    const castArray = Array.isArray(cast) ? cast : (cast ? cast.split(',').map(c => c.trim()) : []);
    
    await db.query(
      `INSERT INTO movies (id, title, year, genre, language, director, "cast", rating, imdb_rating,
                          duration, description, poster, trailer_url, streaming_links, release_date, imdb_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
      [
        movieId, title, parseInt(year), genreArray, language || 'Hindi', director, castArray,
        parseFloat(rating) || 0, parseFloat(imdbRating) || 0, duration, description, poster,
        trailerUrl, JSON.stringify(streamingLinks || []), releaseDate, imdbId
      ]
    );
    
    const result = await db.query('SELECT * FROM movies WHERE id = $1', [movieId]);
    const m = result.rows[0];
    
    res.status(201).json({
      message: 'Movie added successfully',
      movie: {
        id: m.id,
        title: m.title,
        year: m.year,
        genre: m.genre,
        language: m.language,
        director: m.director,
        cast: m.cast,
        rating: m.rating,
        imdbRating: m.imdb_rating,
        duration: m.duration,
        description: m.description,
        poster: m.poster,
        trailerUrl: m.trailer_url,
        streamingLinks: m.streaming_links
      }
    });
  } catch (error) {
    console.error('Add movie error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update movie (admin only)
app.put('/api/movies/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const {
      title, year, genre, language, director, cast, rating, imdbRating,
      duration, description, poster, trailerUrl, streamingLinks, releaseDate, imdbId
    } = req.body;
    
    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;
    
    if (title !== undefined) { updates.push(`title = $${paramCount++}`); values.push(title); }
    if (year !== undefined) { updates.push(`year = $${paramCount++}`); values.push(parseInt(year)); }
    if (genre !== undefined) {
      updates.push(`genre = $${paramCount++}`);
      values.push(Array.isArray(genre) ? genre : genre.split(',').map(g => g.trim()));
    }
    if (language !== undefined) { updates.push(`language = $${paramCount++}`); values.push(language); }
    if (director !== undefined) { updates.push(`director = $${paramCount++}`); values.push(director); }
    if (cast !== undefined) {
      updates.push(`"cast" = $${paramCount++}`);
      values.push(Array.isArray(cast) ? cast : cast.split(',').map(c => c.trim()));
    }
    if (rating !== undefined) { updates.push(`rating = $${paramCount++}`); values.push(parseFloat(rating)); }
    if (imdbRating !== undefined) { updates.push(`imdb_rating = $${paramCount++}`); values.push(parseFloat(imdbRating)); }
    if (duration !== undefined) { updates.push(`duration = $${paramCount++}`); values.push(duration); }
    if (description !== undefined) { updates.push(`description = $${paramCount++}`); values.push(description); }
    if (poster !== undefined) { updates.push(`poster = $${paramCount++}`); values.push(poster); }
    if (trailerUrl !== undefined) { updates.push(`trailer_url = $${paramCount++}`); values.push(trailerUrl); }
    if (streamingLinks !== undefined) {
      updates.push(`streaming_links = $${paramCount++}`);
      values.push(JSON.stringify(streamingLinks));
    }
    if (releaseDate !== undefined) { updates.push(`release_date = $${paramCount++}`); values.push(releaseDate); }
    if (imdbId !== undefined) { updates.push(`imdb_id = $${paramCount++}`); values.push(imdbId); }
    
    if (updates.length === 0) {
      return res.status(400).json({ message: 'No updates provided' });
    }
    
    values.push(req.params.id);
    
    const result = await db.query(
      `UPDATE movies SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    const m = result.rows[0];
    res.json({
      message: 'Movie updated successfully',
      movie: {
        id: m.id,
        title: m.title,
        year: m.year,
        genre: m.genre,
        language: m.language,
        director: m.director,
        cast: m.cast,
        rating: m.rating,
        imdbRating: m.imdb_rating,
        duration: m.duration,
        description: m.description,
        poster: m.poster,
        trailerUrl: m.trailer_url,
        streamingLinks: m.streaming_links
      }
    });
  } catch (error) {
    console.error('Update movie error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete movie (admin only)
app.delete('/api/movies/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    // Remove from users' watchlists and watched
    await db.query(`
      UPDATE users SET 
        watchlist = array_remove(watchlist, $1::uuid),
        watched = array_remove(watched, $1::uuid)
    `, [req.params.id]);
    
    const result = await db.query(
      'DELETE FROM movies WHERE id = $1 RETURNING title',
      [req.params.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    res.json({ message: 'Movie deleted successfully' });
  } catch (error) {
    console.error('Delete movie error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Review Routes =====================

// Get reviews for a movie
app.get('/api/movies/:id/reviews', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT r.*, u.avatar, u.avatar_url
       FROM reviews r
       JOIN users u ON r.user_id = u.id
       WHERE r.movie_id = $1
       ORDER BY r.created_at DESC`,
      [req.params.id]
    );
    
    const reviews = result.rows.map(r => ({
      id: r.id,
      userId: r.user_id,
      username: r.username,
      rating: parseFloat(r.rating),
      content: r.review || '',
      title: null,
      likes: r.likes || [],
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      avatar: r.avatar,
      avatarUrl: r.avatar_url
    }));
    
    res.json(reviews);
  } catch (error) {
    console.error('Get reviews error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/movies/:id/reviews', authenticateToken, async (req, res) => {
  try {
    const { rating, review, content, title } = req.body;
    const reviewText = content || review || '';
    
    if (!rating || rating < 1 || rating > 10) {
      return res.status(400).json({ message: 'Rating must be between 1 and 10' });
    }
    
    // Check movie exists
    const movieResult = await db.query('SELECT id, title FROM movies WHERE id = $1', [req.params.id]);
    if (movieResult.rows.length === 0) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    // Get username
    const userResult = await db.query('SELECT username FROM users WHERE id = $1', [req.user.id]);
    const username = userResult.rows[0].username;
    
    // Check if already reviewed
    const existingReview = await db.query(
      'SELECT id FROM reviews WHERE movie_id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    
    if (existingReview.rows.length > 0) {
      return res.status(400).json({ message: 'You have already reviewed this movie' });
    }
    
    const reviewId = uuidv4();
    
    await db.query(
      `INSERT INTO reviews (id, movie_id, user_id, username, rating, review)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [reviewId, req.params.id, req.user.id, username, parseFloat(rating), reviewText]
    );
    
    // Get updated stats
    const statsResult = await db.query(
      'SELECT AVG(rating) as avg_rating, COUNT(*) as count FROM reviews WHERE movie_id = $1',
      [req.params.id]
    );
    
    await addActivity(req.user.id, 'review', {
      movieId: req.params.id,
      movieTitle: movieResult.rows[0].title,
      rating: parseFloat(rating)
    });
    
    res.status(201).json({
      message: 'Review added successfully',
      review: {
        id: reviewId,
        userId: req.user.id,
        username,
        rating: parseFloat(rating),
        review: review || '',
        createdAt: new Date().toISOString()
      },
      newUserRating: parseFloat(statsResult.rows[0].avg_rating).toFixed(1),
      totalReviews: parseInt(statsResult.rows[0].count)
    });
  } catch (error) {
    console.error('Add review error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.put('/api/movies/:id/reviews/:reviewId', authenticateToken, async (req, res) => {
  try {
    const { rating, review, content } = req.body;
    const reviewText = content || review;
    
    // Check ownership
    const reviewResult = await db.query(
      'SELECT user_id FROM reviews WHERE id = $1 AND movie_id = $2',
      [req.params.reviewId, req.params.id]
    );
    
    if (reviewResult.rows.length === 0) {
      return res.status(404).json({ message: 'Review not found' });
    }
    
    if (reviewResult.rows[0].user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Unauthorized to edit this review' });
    }
    
    const updates = [];
    const values = [];
    let paramCount = 1;
    
    if (rating !== undefined) {
      if (rating < 1 || rating > 10) {
        return res.status(400).json({ message: 'Rating must be between 1 and 10' });
      }
      updates.push(`rating = $${paramCount++}`);
      values.push(parseFloat(rating));
    }
    if (reviewText !== undefined) {
      updates.push(`review = $${paramCount++}`);
      values.push(reviewText);
    }
    
    values.push(req.params.reviewId);
    
    const result = await db.query(
      `UPDATE reviews SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );
    
    // Get updated stats
    const statsResult = await db.query(
      'SELECT AVG(rating) as avg_rating FROM reviews WHERE movie_id = $1',
      [req.params.id]
    );
    
    res.json({
      message: 'Review updated successfully',
      review: result.rows[0],
      newUserRating: parseFloat(statsResult.rows[0].avg_rating).toFixed(1)
    });
  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/movies/:id/reviews/:reviewId', authenticateToken, async (req, res) => {
  try {
    const reviewResult = await db.query(
      'SELECT user_id FROM reviews WHERE id = $1 AND movie_id = $2',
      [req.params.reviewId, req.params.id]
    );
    
    if (reviewResult.rows.length === 0) {
      return res.status(404).json({ message: 'Review not found' });
    }
    
    if (reviewResult.rows[0].user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Unauthorized to delete this review' });
    }
    
    await db.query('DELETE FROM reviews WHERE id = $1', [req.params.reviewId]);
    
    // Get updated stats
    const statsResult = await db.query(
      'SELECT COALESCE(AVG(rating), 0) as avg_rating, COUNT(*) as count FROM reviews WHERE movie_id = $1',
      [req.params.id]
    );
    
    res.json({
      message: 'Review deleted successfully',
      newUserRating: parseFloat(statsResult.rows[0].avg_rating || 0).toFixed(1),
      totalReviews: parseInt(statsResult.rows[0].count)
    });
  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Like/Unlike a review
app.post('/api/movies/:id/reviews/:reviewId/helpful', authenticateToken, async (req, res) => {
  try {
    // Get current likes
    const reviewResult = await db.query(
      'SELECT likes FROM reviews WHERE id = $1 AND movie_id = $2',
      [req.params.reviewId, req.params.id]
    );
    
    if (reviewResult.rows.length === 0) {
      return res.status(404).json({ message: 'Review not found' });
    }
    
    let likes = reviewResult.rows[0].likes || [];
    const userIndex = likes.indexOf(req.user.id);
    
    // Toggle like
    if (userIndex > -1) {
      likes.splice(userIndex, 1);
    } else {
      likes.push(req.user.id);
    }
    
    await db.query(
      'UPDATE reviews SET likes = $1 WHERE id = $2',
      [likes, req.params.reviewId]
    );
    
    res.json({
      message: userIndex > -1 ? 'Review unliked' : 'Review liked',
      likes: likes.length
    });
  } catch (error) {
    console.error('Like review error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Stats =====================

app.get('/api/stats', async (req, res) => {
  try {
    const [moviesCount, usersCount, genresResult, avgRatingResult] = await Promise.all([
      db.query('SELECT COUNT(*) FROM movies'),
      db.query('SELECT COUNT(*) FROM users'),
      db.query('SELECT COUNT(DISTINCT g) FROM movies, unnest(genre) AS g'),
      db.query('SELECT COALESCE(AVG(imdb_rating), 0) as avg FROM movies WHERE imdb_rating > 0')
    ]);
    
    res.json({
      totalMovies: parseInt(moviesCount.rows[0].count) || 0,
      totalUsers: parseInt(usersCount.rows[0].count) || 0,
      genres: parseInt(genresResult.rows[0].count) || 0,
      avgRating: parseFloat(avgRatingResult.rows[0].avg).toFixed(1) || '0.0'
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Admin Routes =====================

// Get all users (admin)
app.get('/api/admin/users', authenticateToken, isAdmin, async (req, res) => {
  try {
    const result = await db.query(`
      SELECT u.id, u.username, u.email, u.role, u.avatar, u.avatar_url, u.created_at,
             array_length(u.watchlist, 1) as watchlist_count,
             array_length(u.watched, 1) as watched_count,
             (SELECT COUNT(*) FROM reviews r WHERE r.user_id = u.id) as review_count
      FROM users u
      ORDER BY u.created_at DESC
    `);
    
    res.json(result.rows.map(u => ({
      id: u.id,
      username: u.username,
      email: u.email,
      role: u.role,
      avatar: u.avatar,
      avatarUrl: u.avatar_url,
      isAdmin: u.role === 'admin',
      createdAt: u.created_at,
      watchlistCount: u.watchlist_count || 0,
      watchedCount: u.watched_count || 0,
      reviewCount: parseInt(u.review_count) || 0
    })));
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update user role (admin)
app.put('/api/admin/users/:userId/role', authenticateToken, isAdmin, async (req, res) => {
  try {
    // Handle both { role: 'admin' } and { isAdmin: true } formats
    let role = req.body.role;
    if (role === undefined && req.body.isAdmin !== undefined) {
      role = req.body.isAdmin ? 'admin' : 'user';
    }
    
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
    
    // Prevent demoting yourself
    if (req.params.userId === req.user.id && role !== 'admin') {
      return res.status(400).json({ message: 'Cannot demote yourself' });
    }
    
    const result = await db.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING username, role',
      [role, req.params.userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({
      message: `User ${result.rows[0].username} is now ${role}`,
      user: result.rows[0]
    });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete user (admin)
app.delete('/api/admin/users/:userId', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { transferAdminTo } = req.body;
    
    // Check target user
    const userResult = await db.query('SELECT role FROM users WHERE id = $1', [userId]);
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // If deleting an admin, require transfer
    if (userResult.rows[0].role === 'admin') {
      // Count remaining admins
      const adminCount = await db.query("SELECT COUNT(*) FROM users WHERE role = 'admin'");
      
      if (parseInt(adminCount.rows[0].count) <= 1) {
        if (!transferAdminTo) {
          return res.status(400).json({ message: 'Must transfer admin role before deleting last admin' });
        }
        
        // Transfer admin role
        await db.query("UPDATE users SET role = 'admin' WHERE id = $1", [transferAdminTo]);
      }
    }
    
    // Prevent self-delete via admin route
    if (userId === req.user.id) {
      return res.status(400).json({ message: 'Cannot delete your own account via admin panel' });
    }
    
    // Remove from followers/following
    await db.query(`
      UPDATE users SET 
        followers = array_remove(followers, $1::uuid),
        following = array_remove(following, $1::uuid)
    `, [userId]);
    
    // Delete user
    await db.query('DELETE FROM users WHERE id = $1', [userId]);
    
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Platform Management =====================

app.get('/api/admin/platforms', authenticateToken, isAdmin, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM platforms ORDER BY name');
    res.json(result.rows.map(p => ({
      id: p.id,
      name: p.name,
      icon: p.icon,
      iconUrl: p.icon_url,
      color: p.color,
      url: p.url,
      active: p.active
    })));
  } catch (error) {
    console.error('Get platforms error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/platforms/active', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM platforms WHERE active = true ORDER BY name');
    res.json(result.rows.map(p => ({
      id: p.id,
      name: p.name,
      icon: p.icon,
      iconUrl: p.icon_url,
      color: p.color,
      url: p.url,
      active: p.active
    })));
  } catch (error) {
    console.error('Get active platforms error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/admin/platforms', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { name, icon, iconUrl, color, url } = req.body;
    
    if (!name) {
      return res.status(400).json({ message: 'Platform name is required' });
    }
    
    // Check duplicate
    const existing = await db.query('SELECT id FROM platforms WHERE LOWER(name) = LOWER($1)', [name]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ message: 'Platform already exists' });
    }
    
    const platformId = uuidv4();
    
    await db.query(
      `INSERT INTO platforms (id, name, icon, icon_url, color, url) VALUES ($1, $2, $3, $4, $5, $6)`,
      [platformId, name.trim(), icon || '▶️', iconUrl || '', color || '#ffd700', url || '']
    );
    
    const result = await db.query('SELECT * FROM platforms WHERE id = $1', [platformId]);
    const p = result.rows[0];
    
    res.status(201).json({
      message: 'Platform added',
      platform: {
        id: p.id,
        name: p.name,
        icon: p.icon,
        iconUrl: p.icon_url,
        color: p.color,
        url: p.url,
        active: p.active
      }
    });
  } catch (error) {
    console.error('Add platform error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.put('/api/admin/platforms/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { name, icon, iconUrl, color, url, active } = req.body;
    
    const updates = [];
    const values = [];
    let paramCount = 1;
    
    if (name !== undefined) { updates.push(`name = $${paramCount++}`); values.push(name.trim()); }
    if (icon !== undefined) { updates.push(`icon = $${paramCount++}`); values.push(icon); }
    if (iconUrl !== undefined) { updates.push(`icon_url = $${paramCount++}`); values.push(iconUrl); }
    if (color !== undefined) { updates.push(`color = $${paramCount++}`); values.push(color); }
    if (url !== undefined) { updates.push(`url = $${paramCount++}`); values.push(url); }
    if (active !== undefined) { updates.push(`active = $${paramCount++}`); values.push(active); }
    
    values.push(req.params.id);
    
    const result = await db.query(
      `UPDATE platforms SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Platform not found' });
    }
    
    const p = result.rows[0];
    res.json({
      message: 'Platform updated',
      platform: {
        id: p.id,
        name: p.name,
        icon: p.icon,
        iconUrl: p.icon_url,
        color: p.color,
        url: p.url,
        active: p.active
      }
    });
  } catch (error) {
    console.error('Update platform error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/admin/platforms/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const result = await db.query('DELETE FROM platforms WHERE id = $1 RETURNING name', [req.params.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Platform not found' });
    }
    
    res.json({ message: 'Platform deleted', platform: result.rows[0] });
  } catch (error) {
    console.error('Delete platform error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Favorites (Actors/Directors) =====================

app.get('/api/favorites', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      'SELECT favorite_actors, favorite_directors FROM users WHERE id = $1',
      [req.user.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({
      favoriteActors: result.rows[0].favorite_actors || [],
      favoriteDirectors: result.rows[0].favorite_directors || []
    });
  } catch (error) {
    console.error('Get favorites error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/favorites/actors', authenticateToken, async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Actor name is required' });
    }
    
    const normalizedName = name.trim();
    
    // Check if already exists
    const checkResult = await db.query(
      'SELECT favorite_actors FROM users WHERE id = $1',
      [req.user.id]
    );
    
    if ((checkResult.rows[0].favorite_actors || []).includes(normalizedName)) {
      return res.status(400).json({ message: 'Actor already in favorites' });
    }
    
    const result = await db.query(
      `UPDATE users SET favorite_actors = array_append(favorite_actors, $1) 
       WHERE id = $2 RETURNING favorite_actors`,
      [normalizedName, req.user.id]
    );
    
    await addActivity(req.user.id, 'favorite_actor', { actorName: normalizedName });
    
    res.json({
      message: 'Actor added to favorites',
      favoriteActors: result.rows[0].favorite_actors
    });
  } catch (error) {
    console.error('Add favorite actor error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/favorites/actors/:name', authenticateToken, async (req, res) => {
  try {
    const name = decodeURIComponent(req.params.name);
    
    const result = await db.query(
      `UPDATE users SET favorite_actors = array_remove(favorite_actors, $1) 
       WHERE id = $2 RETURNING favorite_actors`,
      [name, req.user.id]
    );
    
    res.json({
      message: 'Actor removed from favorites',
      favoriteActors: result.rows[0].favorite_actors
    });
  } catch (error) {
    console.error('Remove favorite actor error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/favorites/directors', authenticateToken, async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Director name is required' });
    }
    
    const normalizedName = name.trim();
    
    const checkResult = await db.query(
      'SELECT favorite_directors FROM users WHERE id = $1',
      [req.user.id]
    );
    
    if ((checkResult.rows[0].favorite_directors || []).includes(normalizedName)) {
      return res.status(400).json({ message: 'Director already in favorites' });
    }
    
    const result = await db.query(
      `UPDATE users SET favorite_directors = array_append(favorite_directors, $1) 
       WHERE id = $2 RETURNING favorite_directors`,
      [normalizedName, req.user.id]
    );
    
    await addActivity(req.user.id, 'favorite_director', { directorName: normalizedName });
    
    res.json({
      message: 'Director added to favorites',
      favoriteDirectors: result.rows[0].favorite_directors
    });
  } catch (error) {
    console.error('Add favorite director error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/favorites/directors/:name', authenticateToken, async (req, res) => {
  try {
    const name = decodeURIComponent(req.params.name);
    
    const result = await db.query(
      `UPDATE users SET favorite_directors = array_remove(favorite_directors, $1) 
       WHERE id = $2 RETURNING favorite_directors`,
      [name, req.user.id]
    );
    
    res.json({
      message: 'Director removed from favorites',
      favoriteDirectors: result.rows[0].favorite_directors
    });
  } catch (error) {
    console.error('Remove favorite director error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Favorite Movies =====================

app.get('/api/favorites/movies', authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT m.* FROM favorite_movies fm
       JOIN movies m ON fm.movie_id = m.id
       WHERE fm.user_id = $1`,
      [req.user.id]
    );
    
    res.json(result.rows.map(m => ({
      id: m.id,
      title: m.title,
      year: m.year,
      genre: m.genre,
      language: m.language,
      director: m.director,
      cast: m.cast,
      rating: m.rating,
      imdbRating: m.imdb_rating,
      poster: m.poster
    })));
  } catch (error) {
    console.error('Get favorite movies error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/favorites/movies/:movieId', authenticateToken, async (req, res) => {
  try {
    const { movieId } = req.params;
    
    const movieResult = await db.query('SELECT id, title, poster FROM movies WHERE id = $1', [movieId]);
    if (movieResult.rows.length === 0) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    const movie = movieResult.rows[0];
    
    // Check if already favorited
    const checkResult = await db.query(
      'SELECT 1 FROM favorite_movies WHERE user_id = $1 AND movie_id = $2',
      [req.user.id, movieId]
    );
    
    if (checkResult.rows.length > 0) {
      return res.status(400).json({ message: 'Movie already in favorites' });
    }
    
    await db.query(
      'INSERT INTO favorite_movies (user_id, movie_id) VALUES ($1, $2)',
      [req.user.id, movieId]
    );
    
    await addActivity(req.user.id, 'favorite', {
      movieId: movie.id,
      movieTitle: movie.title,
      moviePoster: movie.poster
    });
    
    // Get all favorite movie IDs
    const favResult = await db.query(
      'SELECT movie_id FROM favorite_movies WHERE user_id = $1',
      [req.user.id]
    );
    
    res.json({
      message: 'Movie added to favorites',
      favoriteMovies: favResult.rows.map(r => r.movie_id)
    });
  } catch (error) {
    console.error('Add favorite movie error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/favorites/movies/:movieId', authenticateToken, async (req, res) => {
  try {
    await db.query(
      'DELETE FROM favorite_movies WHERE user_id = $1 AND movie_id = $2',
      [req.user.id, req.params.movieId]
    );
    
    const favResult = await db.query(
      'SELECT movie_id FROM favorite_movies WHERE user_id = $1',
      [req.user.id]
    );
    
    res.json({
      message: 'Movie removed from favorites',
      favoriteMovies: favResult.rows.map(r => r.movie_id)
    });
  } catch (error) {
    console.error('Remove favorite movie error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Shelves =====================

app.get('/api/shelves', authenticateToken, async (req, res) => {
  try {
    const result = await db.query('SELECT shelves FROM users WHERE id = $1', [req.user.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const shelves = result.rows[0].shelves || [];
    
    // Populate movies for each shelf
    const shelvesWithMovies = await Promise.all(shelves.map(async (shelf) => {
      if (shelf.movieIds && shelf.movieIds.length > 0) {
        const moviesResult = await db.query(
          'SELECT id, title, year, poster FROM movies WHERE id = ANY($1)',
          [shelf.movieIds]
        );
        return { ...shelf, movies: moviesResult.rows };
      }
      return { ...shelf, movies: [] };
    }));
    
    res.json(shelvesWithMovies);
  } catch (error) {
    console.error('Get shelves error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/shelves', authenticateToken, async (req, res) => {
  try {
    const { name, description, isPublic } = req.body;
    
    if (!name) {
      return res.status(400).json({ message: 'Shelf name is required' });
    }
    
    // Get current shelves
    const userResult = await db.query('SELECT shelves FROM users WHERE id = $1', [req.user.id]);
    const shelves = userResult.rows[0].shelves || [];
    
    // Check for duplicate
    if (shelves.find(s => s.name.toLowerCase() === name.toLowerCase())) {
      return res.status(400).json({ message: 'Shelf with this name already exists' });
    }
    
    const newShelf = {
      id: uuidv4(),
      name: name.trim(),
      description: description || '',
      isPublic: isPublic || false,
      movieIds: [],
      createdAt: new Date().toISOString()
    };
    
    shelves.push(newShelf);
    
    await db.query(
      'UPDATE users SET shelves = $1 WHERE id = $2',
      [JSON.stringify(shelves), req.user.id]
    );
    
    await addActivity(req.user.id, 'create_shelf', { shelfName: newShelf.name, shelfId: newShelf.id });
    
    res.status(201).json({ message: 'Shelf created', shelf: newShelf });
  } catch (error) {
    console.error('Create shelf error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.put('/api/shelves/:shelfId', authenticateToken, async (req, res) => {
  try {
    const { name, description, isPublic } = req.body;
    
    const userResult = await db.query('SELECT shelves FROM users WHERE id = $1', [req.user.id]);
    const shelves = userResult.rows[0].shelves || [];
    
    const shelfIndex = shelves.findIndex(s => s.id === req.params.shelfId);
    if (shelfIndex === -1) {
      return res.status(404).json({ message: 'Shelf not found' });
    }
    
    if (name !== undefined) shelves[shelfIndex].name = name.trim();
    if (description !== undefined) shelves[shelfIndex].description = description;
    if (isPublic !== undefined) shelves[shelfIndex].isPublic = isPublic;
    
    await db.query(
      'UPDATE users SET shelves = $1 WHERE id = $2',
      [JSON.stringify(shelves), req.user.id]
    );
    
    res.json({ message: 'Shelf updated', shelf: shelves[shelfIndex] });
  } catch (error) {
    console.error('Update shelf error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/shelves/:shelfId', authenticateToken, async (req, res) => {
  try {
    const userResult = await db.query('SELECT shelves FROM users WHERE id = $1', [req.user.id]);
    let shelves = userResult.rows[0].shelves || [];
    
    const shelfIndex = shelves.findIndex(s => s.id === req.params.shelfId);
    if (shelfIndex === -1) {
      return res.status(404).json({ message: 'Shelf not found' });
    }
    
    const deleted = shelves.splice(shelfIndex, 1)[0];
    
    await db.query(
      'UPDATE users SET shelves = $1 WHERE id = $2',
      [JSON.stringify(shelves), req.user.id]
    );
    
    res.json({ message: 'Shelf deleted', shelf: deleted });
  } catch (error) {
    console.error('Delete shelf error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/shelves/:shelfId/movies/:movieId', authenticateToken, async (req, res) => {
  try {
    const { shelfId, movieId } = req.params;
    
    // Check movie exists
    const movieResult = await db.query('SELECT id, title FROM movies WHERE id = $1', [movieId]);
    if (movieResult.rows.length === 0) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    const userResult = await db.query('SELECT shelves FROM users WHERE id = $1', [req.user.id]);
    const shelves = userResult.rows[0].shelves || [];
    
    const shelfIndex = shelves.findIndex(s => s.id === shelfId);
    if (shelfIndex === -1) {
      return res.status(404).json({ message: 'Shelf not found' });
    }
    
    if (shelves[shelfIndex].movieIds.includes(movieId)) {
      return res.status(400).json({ message: 'Movie already in shelf' });
    }
    
    shelves[shelfIndex].movieIds.push(movieId);
    
    await db.query(
      'UPDATE users SET shelves = $1 WHERE id = $2',
      [JSON.stringify(shelves), req.user.id]
    );
    
    await addActivity(req.user.id, 'add_to_shelf', {
      shelfName: shelves[shelfIndex].name,
      shelfId,
      movieId,
      movieTitle: movieResult.rows[0].title
    });
    
    res.json({ message: 'Movie added to shelf', shelf: shelves[shelfIndex] });
  } catch (error) {
    console.error('Add to shelf error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/shelves/:shelfId/movies/:movieId', authenticateToken, async (req, res) => {
  try {
    const { shelfId, movieId } = req.params;
    
    const userResult = await db.query('SELECT shelves FROM users WHERE id = $1', [req.user.id]);
    const shelves = userResult.rows[0].shelves || [];
    
    const shelfIndex = shelves.findIndex(s => s.id === shelfId);
    if (shelfIndex === -1) {
      return res.status(404).json({ message: 'Shelf not found' });
    }
    
    const movieIndex = shelves[shelfIndex].movieIds.indexOf(movieId);
    if (movieIndex === -1) {
      return res.status(400).json({ message: 'Movie not in shelf' });
    }
    
    shelves[shelfIndex].movieIds.splice(movieIndex, 1);
    
    await db.query(
      'UPDATE users SET shelves = $1 WHERE id = $2',
      [JSON.stringify(shelves), req.user.id]
    );
    
    res.json({ message: 'Movie removed from shelf', shelf: shelves[shelfIndex] });
  } catch (error) {
    console.error('Remove from shelf error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Collections =====================

app.get('/api/collections/smart', async (req, res) => {
  try {
    // Top Rated (IMDb >= 8)
    const topRatedResult = await db.query(
      `SELECT * FROM movies WHERE imdb_rating >= 8 ORDER BY imdb_rating DESC LIMIT 12`
    );
    
    // New Releases (current year or last year)
    const currentYear = new Date().getFullYear();
    const newReleasesResult = await db.query(
      `SELECT * FROM movies WHERE year >= $1 ORDER BY year DESC, release_date DESC NULLS LAST LIMIT 12`,
      [currentYear - 1]
    );
    
    // Trending (most reviewed)
    const trendingResult = await db.query(
      `SELECT m.*, COUNT(r.id) as review_count 
       FROM movies m 
       LEFT JOIN reviews r ON m.id = r.movie_id 
       GROUP BY m.id 
       ORDER BY COUNT(r.id) DESC 
       LIMIT 12`
    );
    
    // User Favorites (highest user ratings)
    const userFavResult = await db.query(
      `SELECT m.*, AVG(r.rating) as avg_rating, COUNT(r.id) as review_count
       FROM movies m
       JOIN reviews r ON m.id = r.movie_id
       GROUP BY m.id
       HAVING COUNT(r.id) >= 1
       ORDER BY avg_rating DESC
       LIMIT 12`
    );
    
    const mapMovie = m => ({
      id: m.id,
      title: m.title,
      year: m.year,
      genre: m.genre,
      language: m.language,
      director: m.director,
      cast: m.cast,
      rating: m.rating,
      imdbRating: m.imdb_rating,
      poster: m.poster
    });
    
    res.json({
      topRated: topRatedResult.rows.map(mapMovie),
      newReleases: newReleasesResult.rows.map(mapMovie),
      trending: trendingResult.rows.map(mapMovie),
      userFavorites: userFavResult.rows.map(mapMovie)
    });
  } catch (error) {
    console.error('Get collections error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Recommendations
app.get('/api/recommendations', authenticateToken, async (req, res) => {
  try {
    // Get user's watched movies for genre preferences
    const userResult = await db.query('SELECT watched FROM users WHERE id = $1', [req.user.id]);
    const watchedIds = userResult.rows[0].watched || [];
    
    if (watchedIds.length === 0) {
      // Return popular movies if no watch history
      const result = await db.query(
        `SELECT * FROM movies ORDER BY imdb_rating DESC NULLS LAST LIMIT 20`
      );
      return res.json(result.rows.map(m => ({
        id: m.id,
        title: m.title,
        year: m.year,
        genre: m.genre,
        poster: m.poster,
        imdbRating: m.imdb_rating,
        reason: 'Popular movie'
      })));
    }
    
    // Get genres from watched movies
    const watchedResult = await db.query(
      'SELECT DISTINCT unnest(genre) as genre FROM movies WHERE id = ANY($1)',
      [watchedIds]
    );
    const preferredGenres = watchedResult.rows.map(r => r.genre);
    
    // Get recommendations based on genres
    const result = await db.query(
      `SELECT * FROM movies 
       WHERE NOT (id = ANY($1)) AND genre && $2
       ORDER BY imdb_rating DESC NULLS LAST
       LIMIT 20`,
      [watchedIds, preferredGenres]
    );
    
    res.json(result.rows.map(m => ({
      id: m.id,
      title: m.title,
      year: m.year,
      genre: m.genre,
      poster: m.poster,
      imdbRating: m.imdb_rating,
      reason: `Based on your interest in ${m.genre.filter(g => preferredGenres.includes(g)).join(', ')}`
    })));
  } catch (error) {
    console.error('Get recommendations error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Social Feed =====================

app.get('/api/social/feed', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    
    const result = await db.query(
      `SELECT a.*, u.username, u.avatar, u.avatar_url
       FROM activity_feed a
       JOIN users u ON a.user_id = u.id
       ORDER BY a.created_at DESC
       LIMIT $1`,
      [limit]
    );
    
    res.json(result.rows.map(a => ({
      id: a.id,
      userId: a.user_id,
      username: a.username,
      avatar: a.avatar,
      avatarUrl: a.avatar_url,
      type: a.type,
      data: a.data,
      createdAt: a.created_at
    })));
  } catch (error) {
    console.error('Get feed error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/social/feed/following', authenticateToken, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    
    // Get user's following list
    const userResult = await db.query('SELECT following FROM users WHERE id = $1', [req.user.id]);
    const following = userResult.rows[0].following || [];
    
    if (following.length === 0) {
      return res.json([]);
    }
    
    const result = await db.query(
      `SELECT a.*, u.username, u.avatar, u.avatar_url
       FROM activity_feed a
       JOIN users u ON a.user_id = u.id
       WHERE a.user_id = ANY($1)
       ORDER BY a.created_at DESC
       LIMIT $2`,
      [following, limit]
    );
    
    res.json(result.rows.map(a => ({
      id: a.id,
      userId: a.user_id,
      username: a.username,
      avatar: a.avatar,
      avatarUrl: a.avatar_url,
      type: a.type,
      data: a.data,
      createdAt: a.created_at
    })));
  } catch (error) {
    console.error('Get following feed error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Social follow routes (duplicate endpoints for compatibility)
app.post('/api/social/follow/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    
    if (userId === req.user.id) {
      return res.status(400).json({ message: 'Cannot follow yourself' });
    }
    
    const targetResult = await db.query('SELECT username FROM users WHERE id = $1', [userId]);
    if (targetResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const checkResult = await db.query('SELECT following FROM users WHERE id = $1', [req.user.id]);
    if ((checkResult.rows[0].following || []).includes(userId)) {
      return res.status(400).json({ message: 'Already following this user' });
    }
    
    await db.query(
      'UPDATE users SET following = array_append(following, $1::uuid) WHERE id = $2',
      [userId, req.user.id]
    );
    await db.query(
      'UPDATE users SET followers = array_append(followers, $1::uuid) WHERE id = $2',
      [req.user.id, userId]
    );
    
    await addActivity(req.user.id, 'followed', {
      targetUserId: userId,
      targetUsername: targetResult.rows[0].username
    });
    
    const result = await db.query('SELECT following FROM users WHERE id = $1', [req.user.id]);
    
    res.json({ message: 'Now following user', following: result.rows[0].following });
  } catch (error) {
    console.error('Social follow error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.delete('/api/social/follow/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    
    await db.query(
      'UPDATE users SET following = array_remove(following, $1::uuid) WHERE id = $2',
      [userId, req.user.id]
    );
    await db.query(
      'UPDATE users SET followers = array_remove(followers, $1::uuid) WHERE id = $2',
      [req.user.id, userId]
    );
    
    const result = await db.query('SELECT following FROM users WHERE id = $1', [req.user.id]);
    
    res.json({ message: 'Unfollowed user', following: result.rows[0].following });
  } catch (error) {
    console.error('Social unfollow error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== Metadata Routes =====================

app.get('/api/genres', async (req, res) => {
  try {
    const result = await db.query('SELECT DISTINCT unnest(genre) as genre FROM movies ORDER BY genre');
    res.json(result.rows.map(r => r.genre));
  } catch (error) {
    console.error('Get genres error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/languages', async (req, res) => {
  try {
    const result = await db.query('SELECT DISTINCT language FROM movies WHERE language IS NOT NULL ORDER BY language');
    res.json(result.rows.map(r => r.language));
  } catch (error) {
    console.error('Get languages error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/years', async (req, res) => {
  try {
    const result = await db.query('SELECT DISTINCT year FROM movies WHERE year IS NOT NULL ORDER BY year DESC');
    res.json(result.rows.map(r => r.year));
  } catch (error) {
    console.error('Get years error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/actors', async (req, res) => {
  try {
    const result = await db.query('SELECT DISTINCT unnest("cast") as actor FROM movies ORDER BY actor');
    res.json(result.rows.map(r => r.actor));
  } catch (error) {
    console.error('Get actors error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/directors', async (req, res) => {
  try {
    const result = await db.query('SELECT DISTINCT director FROM movies WHERE director IS NOT NULL ORDER BY director');
    res.json(result.rows.map(r => r.director));
  } catch (error) {
    console.error('Get directors error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get user by ID (simple version)
app.get('/api/users/:userId', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT id, username, avatar, avatar_url, cover_photo, display_name, settings,
              favorite_actors, favorite_directors, shelves,
              array_length(followers, 1) as follower_count,
              array_length(following, 1) as following_count,
              array_length(watched, 1) as watched_count,
              array_length(watchlist, 1) as watchlist_count,
              created_at
       FROM users WHERE id = $1`,
      [req.params.userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const u = result.rows[0];
    
    // Get review count
    const reviewResult = await db.query('SELECT COUNT(*) FROM reviews WHERE user_id = $1', [req.params.userId]);
    
    res.json({
      id: u.id,
      username: u.username,
      avatar: u.avatar,
      avatarUrl: u.avatar_url,
      coverPhoto: u.cover_photo,
      displayName: u.display_name,
      settings: u.settings,
      favoriteActors: u.favorite_actors || [],
      favoriteDirectors: u.favorite_directors || [],
      shelves: u.shelves || [],
      followerCount: parseInt(u.follower_count) || 0,
      followingCount: parseInt(u.following_count) || 0,
      watchedCount: parseInt(u.watched_count) || 0,
      watchlistCount: parseInt(u.watchlist_count) || 0,
      reviewCount: parseInt(reviewResult.rows[0].count) || 0,
      createdAt: u.created_at
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// User profile
app.get('/api/users/:userId/profile', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT id, username, avatar, avatar_url, cover_photo, display_name, settings,
              array_length(followers, 1) as follower_count,
              array_length(following, 1) as following_count,
              array_length(watched, 1) as watched_count,
              created_at
       FROM users WHERE id = $1`,
      [req.params.userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const u = result.rows[0];
    
    // Get review count
    const reviewResult = await db.query('SELECT COUNT(*) FROM reviews WHERE user_id = $1', [req.params.userId]);
    
    // Get recent reviews
    const recentReviewsResult = await db.query(
      `SELECT r.*, m.title as movie_title, m.poster as movie_poster
       FROM reviews r
       JOIN movies m ON r.movie_id = m.id
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC
       LIMIT 5`,
      [req.params.userId]
    );
    
    res.json({
      id: u.id,
      username: u.username,
      avatar: u.avatar,
      avatarUrl: u.avatar_url,
      coverPhoto: u.cover_photo,
      displayName: u.display_name,
      settings: u.settings,
      followerCount: u.follower_count || 0,
      followingCount: u.following_count || 0,
      watchedCount: u.watched_count || 0,
      reviewCount: parseInt(reviewResult.rows[0].count) || 0,
      createdAt: u.created_at,
      recentReviews: recentReviewsResult.rows.map(r => ({
        id: r.id,
        rating: r.rating,
        review: r.review,
        movieTitle: r.movie_title,
        moviePoster: r.movie_poster,
        createdAt: r.created_at
      }))
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Share movie data
app.get('/api/share/:movieId', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, title, year, poster, description, imdb_rating, director FROM movies WHERE id = $1',
      [req.params.movieId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    const m = result.rows[0];
    res.json({
      id: m.id,
      title: m.title,
      year: m.year,
      poster: m.poster,
      description: m.description,
      imdbRating: m.imdb_rating,
      director: m.director,
      shareUrl: `${req.protocol}://${req.get('host')}/movie/${m.id}`
    });
  } catch (error) {
    console.error('Get share data error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===================== OMDB API =====================

app.get('/api/omdb/search', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { query, year } = req.query;
    
    if (!query) {
      return res.status(400).json({ message: 'Search query required' });
    }
    
    let url = `http://www.omdbapi.com/?apikey=${OMDB_API_KEY}&s=${encodeURIComponent(query)}&type=movie`;
    if (year) url += `&y=${year}`;
    
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.Response === 'False') {
      return res.json([]);
    }
    
    res.json(data.Search || []);
  } catch (error) {
    console.error('OMDB search error:', error);
    res.status(500).json({ message: 'Failed to search OMDB', error: error.message });
  }
});

app.get('/api/omdb/movie/:imdbId', authenticateToken, isAdmin, async (req, res) => {
  try {
    const url = `http://www.omdbapi.com/?apikey=${OMDB_API_KEY}&i=${req.params.imdbId}&plot=full`;
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.Response === 'False') {
      return res.status(404).json({ message: 'Movie not found' });
    }
    
    res.json(data);
  } catch (error) {
    console.error('OMDB fetch error:', error);
    res.status(500).json({ message: 'Failed to fetch from OMDB', error: error.message });
  }
});

app.post('/api/omdb/import', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { imdbId } = req.body;
    
    if (!imdbId) {
      return res.status(400).json({ message: 'IMDB ID required' });
    }
    
    // Check if movie already exists
    const existing = await db.query('SELECT id FROM movies WHERE imdb_id = $1', [imdbId]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ message: 'Movie already exists in database' });
    }
    
    // Fetch from OMDB
    const url = `http://www.omdbapi.com/?apikey=${OMDB_API_KEY}&i=${imdbId}&plot=full`;
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.Response === 'False') {
      return res.status(404).json({ message: 'Movie not found on OMDB' });
    }
    
    // Parse data
    const genres = data.Genre ? data.Genre.split(', ') : [];
    const cast = data.Actors ? data.Actors.split(', ') : [];
    const imdbRating = parseFloat(data.imdbRating) || 0;
    const year = parseInt(data.Year) || new Date().getFullYear();
    
    // Insert movie
    const result = await db.query(
      `INSERT INTO movies (title, year, genre, language, director, "cast", imdb_rating, duration, description, poster, imdb_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        data.Title,
        year,
        genres,
        data.Language ? data.Language.split(', ')[0] : 'English',
        data.Director || 'Unknown',
        cast,
        imdbRating,
        data.Runtime || null,
        data.Plot || '',
        data.Poster !== 'N/A' ? data.Poster : null,
        imdbId
      ]
    );
    
    const m = result.rows[0];
    res.json({
      message: 'Movie imported successfully',
      movie: {
        id: m.id,
        title: m.title,
        year: m.year,
        genre: m.genre,
        poster: m.poster,
        imdbRating: m.imdb_rating
      }
    });
  } catch (error) {
    console.error('OMDB import error:', error);
    res.status(500).json({ message: 'Failed to import movie', error: error.message });
  }
});

// ===================== Start Server =====================

async function startServer() {
  try {
    const dbInitialized = await db.initializeDatabase();
    
    if (!dbInitialized) {
      console.error('❌ Failed to initialize database. Please ensure PostgreSQL is running.');
      process.exit(1);
    }
    
    // Hash default passwords if needed
    const defaultUsers = [
      { email: 'admin@movielib.com', password: 'admin123' },
      { email: 'john@example.com', password: 'password123' }
    ];
    
    for (const user of defaultUsers) {
      const result = await db.query('SELECT password FROM users WHERE email = $1', [user.email]);
      if (result.rows.length > 0) {
        const stored = result.rows[0].password;
        // Verify password works, if not re-hash it
        let needsRehash = false;
        try {
          const isValid = await bcrypt.compare(user.password, stored);
          if (!isValid) {
            needsRehash = true;
          }
        } catch (err) {
          needsRehash = true;
        }
        
        if (needsRehash) {
          const hashed = await bcrypt.hash(user.password, 10);
          await db.query('UPDATE users SET password = $1 WHERE email = $2', [hashed, user.email]);
          console.log(`  🔐 Fixed password for ${user.email}`);
        }
      }
    }
    
    app.listen(PORT, () => {
      console.log(`
╔══════════════════════════════════════════════════════════╗
║           🎬 Movie Library Backend Server 🎬              ║
╠══════════════════════════════════════════════════════════╣
║  Server running at: http://localhost:${PORT}               ║
║  Database: PostgreSQL ✅                                  ║
║                                                          ║
║  Default Admin Credentials:                              ║
║  Email: admin@movielib.com                               ║
║  Password: admin123                                      ║
║                                                          ║
║  Test User Credentials:                                  ║
║  Email: john@example.com                                 ║
║  Password: password123                                   ║
╚══════════════════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
