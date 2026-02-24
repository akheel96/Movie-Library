import { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../App';
import ShareModal from '../components/ShareModal';

function MovieDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { 
    user, 
    isInWatchlist, 
    isWatched, 
    addToWatchlist, 
    removeFromWatchlist, 
    markAsWatched, 
    removeFromWatched 
  } = useContext(AuthContext);
  
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  // Reviews state
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 8, title: '', content: '' });
  const [reviewError, setReviewError] = useState('');
  const [editingReview, setEditingReview] = useState(null);
  const [userHasReviewed, setUserHasReviewed] = useState(false);

  // Shelf modal state
  const [showShelfModal, setShowShelfModal] = useState(false);
  const [shelves, setShelves] = useState([]);
  const [shelvesLoading, setShelvesLoading] = useState(false);
  const [newShelfName, setNewShelfName] = useState('');
  const [creatingShelf, setCreatingShelf] = useState(false);

  // Share modal state
  const [showShareModal, setShowShareModal] = useState(false);
  
  // Favorite state
  const [isFavorite, setIsFavorite] = useState(false);
  
  // Platforms state for custom icons
  const [platformsData, setPlatformsData] = useState([]);

  useEffect(() => {
    fetchMovie();
    fetchReviews();
    fetchPlatforms();
    if (user) {
      checkFavoriteStatus();
    }
  }, [id, user]);

  const fetchPlatforms = async () => {
    try {
      const response = await axios.get('/api/platforms/active');
      setPlatformsData(response.data);
    } catch (err) {
      // Ignore - will fall back to default icons
    }
  };

  const checkFavoriteStatus = async () => {
    try {
      const response = await axios.get('/api/favorites/movies');
      setIsFavorite(response.data.some(m => m.id === id));
    } catch (err) {
      // Ignore
    }
  };

  const handleFavoriteToggle = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    
    setActionLoading(true);
    setActionMessage('');
    try {
      if (isFavorite) {
        await axios.delete(`/api/favorites/movies/${id}`);
        setIsFavorite(false);
        setActionMessage('Removed from favorites');
      } else {
        await axios.post(`/api/favorites/movies/${id}`);
        setIsFavorite(true);
        setActionMessage('Added to favorites');
      }
    } catch (err) {
      setActionMessage(err.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(false);
      setTimeout(() => setActionMessage(''), 3000);
    }
  };

  const fetchMovie = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`/api/movies/${id}`);
      setMovie(response.data);
      setError('');
    } catch (err) {
      setError('Movie not found');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchReviews = async () => {
    try {
      setReviewsLoading(true);
      const response = await axios.get(`/api/movies/${id}/reviews`);
      setReviews(response.data || []);
      
      // Check if user has already reviewed
      if (user) {
        const userReview = response.data?.find(r => r.userId === user.id);
        setUserHasReviewed(!!userReview);
      }
    } catch (err) {
      console.error('Failed to fetch reviews:', err);
    } finally {
      setReviewsLoading(false);
    }
  };

  const handleWatchlistToggle = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    
    setActionLoading(true);
    setActionMessage('');
    try {
      if (isInWatchlist(id)) {
        await removeFromWatchlist(id);
        setActionMessage('Removed from watchlist');
      } else {
        await addToWatchlist(id);
        setActionMessage('Added to watchlist');
      }
    } catch (err) {
      setActionMessage(err.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(false);
      setTimeout(() => setActionMessage(''), 3000);
    }
  };

  const handleWatchedToggle = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    
    setActionLoading(true);
    setActionMessage('');
    try {
      if (isWatched(id)) {
        await removeFromWatched(id);
        setActionMessage('Removed from watched');
      } else {
        await markAsWatched(id);
        setActionMessage('Marked as watched');
      }
    } catch (err) {
      setActionMessage(err.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(false);
      setTimeout(() => setActionMessage(''), 3000);
    }
  };

  const fetchShelves = async () => {
    if (!user) return;
    try {
      setShelvesLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/shelves', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setShelves(response.data);
    } catch (err) {
      console.error('Failed to fetch shelves:', err);
    } finally {
      setShelvesLoading(false);
    }
  };

  const handleAddToShelf = async (shelfId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`/api/shelves/${shelfId}/movies/${id}`, 
        {},
        { headers: { Authorization: `Bearer ${token}` }}
      );
      setShowShelfModal(false);
      setActionMessage('Added to shelf!');
      setTimeout(() => setActionMessage(''), 3000);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add to shelf');
    }
  };

  const handleCreateShelfAndAdd = async () => {
    if (!newShelfName.trim()) return;
    
    setCreatingShelf(true);
    try {
      const token = localStorage.getItem('token');
      // Create the shelf
      const createRes = await axios.post('/api/shelves', 
        { name: newShelfName.trim(), description: '' },
        { headers: { Authorization: `Bearer ${token}` }}
      );
      
      // Add current movie to the new shelf
      const newShelfId = createRes.data.shelf.id;
      await axios.post(`/api/shelves/${newShelfId}/movies/${id}`, 
        {},
        { headers: { Authorization: `Bearer ${token}` }}
      );
      
      setShowShelfModal(false);
      setNewShelfName('');
      setActionMessage(`Created "${newShelfName.trim()}" and added movie!`);
      setTimeout(() => setActionMessage(''), 3000);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create shelf');
    } finally {
      setCreatingShelf(false);
    }
  };

  const handleShare = () => {
    setShowShareModal(true);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      setActionMessage('Link copied to clipboard!');
      setTimeout(() => setActionMessage(''), 3000);
    }).catch(() => {
      setActionMessage('Failed to copy link');
      setTimeout(() => setActionMessage(''), 3000);
    });
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');
    
    if (!user) {
      navigate('/login');
      return;
    }

    try {
      if (editingReview) {
        // Update existing review
        await axios.put(`/api/movies/${id}/reviews/${editingReview.id}`, reviewForm);
        setActionMessage('Review updated!');
      } else {
        // Add new review
        await axios.post(`/api/movies/${id}/reviews`, reviewForm);
        setActionMessage('Review added!');
      }
      
      setShowReviewForm(false);
      setReviewForm({ rating: 8, title: '', content: '' });
      setEditingReview(null);
      fetchReviews();
      fetchMovie(); // Refresh to get updated ratings
      setTimeout(() => setActionMessage(''), 3000);
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Failed to submit review');
    }
  };

  const handleEditReview = (review) => {
    setEditingReview(review);
    setReviewForm({
      rating: review.rating,
      title: review.title || '',
      content: review.content
    });
    setShowReviewForm(true);
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm('Are you sure you want to delete your review?')) return;
    
    try {
      await axios.delete(`/api/movies/${id}/reviews/${reviewId}`);
      setActionMessage('Review deleted');
      fetchReviews();
      fetchMovie();
      setUserHasReviewed(false);
      setTimeout(() => setActionMessage(''), 3000);
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Failed to delete review');
    }
  };

  const handleMarkHelpful = async (reviewId) => {
    if (!user) {
      navigate('/login');
      return;
    }
    
    try {
      await axios.post(`/api/movies/${id}/reviews/${reviewId}/helpful`);
      fetchReviews();
    } catch (err) {
      console.error('Failed to mark helpful:', err);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading">
          <div className="loading-spinner"></div>
          <p>Loading movie details...</p>
        </div>
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="container">
        <div className="empty-state">
          <h3>{error || 'Movie not found'}</h3>
          <button className="btn btn-primary" onClick={() => navigate('/')}>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const inWatchlist = isInWatchlist(id);
  const watched = isWatched(id);
  const imdbRating = Number(movie.imdbRating) || Number(movie.rating) || 0;
  const userRating = Number(movie.userRating) || 0;

  return (
    <div className="container">
      <button 
        className="btn btn-secondary" 
        onClick={() => navigate(-1)}
        style={{ marginBottom: '1rem' }}
      >
        ← Back
      </button>

      {actionMessage && (
        <div className="success-message" style={{ marginBottom: '1rem' }}>
          {actionMessage}
        </div>
      )}

      <div className="movie-detail">
        <div>
          <img 
            src={movie.poster} 
            alt={movie.title} 
            className="movie-detail-poster"
            onError={(e) => {
              e.target.src = 'https://via.placeholder.com/300x450?text=No+Poster';
            }}
          />
          
          {/* Action Buttons */}
          <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <button 
              className={`btn ${inWatchlist ? 'btn-primary' : 'btn-secondary'}`}
              onClick={handleWatchlistToggle}
              disabled={actionLoading}
              style={{ width: '100%' }}
            >
              {inWatchlist ? '✓ In Watchlist' : '+ Add to Watchlist'}
            </button>
            <button 
              className={`btn ${watched ? 'btn-success' : 'btn-secondary'}`}
              onClick={handleWatchedToggle}
              disabled={actionLoading}
              style={{ width: '100%' }}
            >
              {watched ? '✓ Watched' : 'Mark as Watched'}
            </button>
            <button 
              className={`btn ${isFavorite ? 'btn-favorite active' : 'btn-favorite'}`}
              onClick={handleFavoriteToggle}
              disabled={actionLoading}
              style={{ width: '100%' }}
            >
              {isFavorite ? '❤️ Favorited' : '🤍 Add to Favorites'}
            </button>
            {user && (
              <button 
                className="btn btn-secondary"
                onClick={() => {
                  fetchShelves();
                  setShowShelfModal(true);
                }}
                style={{ width: '100%' }}
              >
                📚 Add to Shelf
              </button>
            )}
            <button 
              className="btn btn-secondary"
              onClick={handleShare}
              style={{ width: '100%' }}
            >
              🔗 Share
            </button>
          </div>
        </div>

        <div className="movie-detail-info">
          <h1>{movie.title}</h1>
          
          <div className="movie-detail-meta">
            <span>{movie.year}</span>
            <span>{movie.duration}</span>
            <span>{movie.language}</span>
            {movie.imdbId && <span className="imdb-badge">IMDB</span>}
            {watched && <span style={{ color: 'var(--success-color)' }}>✓ Watched</span>}
            {inWatchlist && !watched && <span style={{ color: 'var(--primary-color)' }}>In Watchlist</span>}
          </div>

          {/* Dual Rating Display */}
          <div className="dual-rating">
            <div className="rating-box imdb-rating">
              <span className="rating-label">IMDB Rating</span>
              <div className="rating-display">
                <span className="rating-star">★</span>
                <span className="rating-value">{imdbRating.toFixed(1)}</span>
                <span className="rating-max">/10</span>
              </div>
            </div>
            <div className="rating-box user-rating">
              <span className="rating-label">User Rating</span>
              <div className="rating-display">
                <span className="rating-star">★</span>
                {userRating > 0 ? (
                  <>
                    <span className="rating-value">{userRating.toFixed(1)}</span>
                    <span className="rating-max">/10</span>
                    <span className="review-count">({movie.reviewCount || 0} reviews)</span>
                  </>
                ) : (
                  <span className="no-rating">No reviews yet</span>
                )}
              </div>
            </div>
          </div>

          <div className="detail-section">
            <h3>Genre</h3>
            <div className="genre-tags">
              {movie.genre.map(g => (
                <span 
                  key={g} 
                  className="genre-tag"
                  onClick={() => navigate(`/?genre=${encodeURIComponent(g)}`)}
                  title={`Browse ${g} movies`}
                >
                  {g}
                </span>
              ))}
            </div>
          </div>

          <div className="detail-section">
            <h3>Director</h3>
            <p>{movie.director}</p>
          </div>

          <div className="detail-section">
            <h3>Cast</h3>
            <p className="cast-list">{movie.cast.join(', ')}</p>
          </div>

          <p className="movie-detail-description">{movie.description}</p>

          {/* YouTube Trailer Section */}
          {movie.trailerUrl && (
            <div className="trailer-section">
              <h3>🎬 Watch Trailer</h3>
              <div className="trailer-container">
                <iframe
                  src={movie.trailerUrl.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/')}
                  title={`${movie.title} - Trailer`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                ></iframe>
              </div>
            </div>
          )}

          {movie.streamingLinks && movie.streamingLinks.length > 0 && (
            <div className="streaming-section">
              <h3>Where to Watch</h3>
              <div className="streaming-links">
                {movie.streamingLinks.map((link, index) => (
                  <a 
                    key={index}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="streaming-link"
                  >
                    {getPlatformIcon(link.platform, platformsData)} {link.platform}
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="detail-section" style={{ marginTop: '2rem' }}>
            <h3>Release Date</h3>
            <p>{new Date(movie.releaseDate).toLocaleDateString('en-IN', {
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}</p>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <div className="reviews-section">
        <div className="reviews-header">
          <h2>User Reviews ({reviews.length})</h2>
          {user && !userHasReviewed && !showReviewForm && (
            <button 
              className="btn btn-primary"
              onClick={() => setShowReviewForm(true)}
            >
              Write a Review
            </button>
          )}
        </div>

        {/* Review Form */}
        {showReviewForm && (
          <div className="review-form-container">
            <h3>{editingReview ? 'Edit Your Review' : 'Write a Review'}</h3>
            <form onSubmit={handleReviewSubmit} className="review-form">
              <div className="form-group">
                <label>Your Rating *</label>
                <div className="rating-input">
                  <input
                    type="range"
                    min="1"
                    max="10"
                    step="0.5"
                    value={reviewForm.rating}
                    onChange={(e) => setReviewForm({...reviewForm, rating: parseFloat(e.target.value)})}
                  />
                  <span className="rating-preview">★ {reviewForm.rating}/10</span>
                </div>
              </div>
              
              <div className="form-group">
                <label>Review Title (optional)</label>
                <input
                  type="text"
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm({...reviewForm, title: e.target.value})}
                  placeholder="Sum up your thoughts..."
                  maxLength="100"
                />
              </div>
              
              <div className="form-group">
                <label>Your Review *</label>
                <textarea
                  value={reviewForm.content}
                  onChange={(e) => setReviewForm({...reviewForm, content: e.target.value})}
                  placeholder="What did you think about this movie? (min 10 characters)"
                  rows="4"
                  required
                  minLength="10"
                />
              </div>

              {reviewError && <div className="error-message">{reviewError}</div>}
              
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingReview ? 'Update Review' : 'Submit Review'}
                </button>
                <button 
                  type="button" 
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowReviewForm(false);
                    setEditingReview(null);
                    setReviewForm({ rating: 8, title: '', content: '' });
                    setReviewError('');
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Reviews List */}
        {reviewsLoading ? (
          <div className="loading">
            <div className="loading-spinner"></div>
            <p>Loading reviews...</p>
          </div>
        ) : reviews.length > 0 ? (
          <div className="reviews-list">
            {reviews.map(review => (
              <div key={review.id} className="review-card">
                <div className="review-header">
                  <div className="review-user">
                    <span className="review-avatar">{review.username?.charAt(0).toUpperCase()}</span>
                    <span className="review-username">{review.username}</span>
                  </div>
                  <div className="review-rating">★ {review.rating}/10</div>
                </div>
                
                {review.title && <h4 className="review-title">{review.title}</h4>}
                <p className="review-content">{review.content}</p>
                
                <div className="review-footer">
                  <span className="review-date">
                    {new Date(review.createdAt).toLocaleDateString('en-IN', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    })}
                    {review.updatedAt && ' (edited)'}
                  </span>
                  
                  <div className="review-actions">
                    <button 
                      className="helpful-btn"
                      onClick={() => handleMarkHelpful(review.id)}
                    >
                      👍 Helpful ({review.helpful || 0})
                    </button>
                    
                    {user && review.userId === user.id && (
                      <>
                        <button 
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleEditReview(review)}
                        >
                          Edit
                        </button>
                        <button 
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteReview(review.id)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="no-reviews">
            <p>No reviews yet. Be the first to review this movie!</p>
            {!user && (
              <button className="btn btn-primary" onClick={() => navigate('/login')}>
                Login to Review
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add to Shelf Modal - Enhanced */}
      {showShelfModal && (
        <div className="modal-overlay" onClick={() => setShowShelfModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '450px' }}>
            <div className="modal-header">
              <h2>📚 Add to Shelf</h2>
              <button className="modal-close" onClick={() => setShowShelfModal(false)}>×</button>
            </div>
            <div style={{ padding: '1.25rem' }}>
              {shelvesLoading ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                  <span className="loading-spinner"></span>
                  <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading shelves...</p>
                </div>
              ) : (
                <>
                  {/* Quick Actions: Watchlist & Watched */}
                  <div style={{ marginBottom: '1rem' }}>
                    <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>
                      Quick add:
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        onClick={() => {
                          if (!isInWatchlist) {
                            addToWatchlist(id);
                            setShowShelfModal(false);
                          }
                        }}
                        disabled={isInWatchlist}
                        style={{
                          flex: 1,
                          padding: '0.75rem',
                          background: isInWatchlist ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-tertiary)',
                          border: `1px solid ${isInWatchlist ? 'rgba(59, 130, 246, 0.3)' : 'var(--border-subtle)'}`,
                          borderRadius: '8px',
                          cursor: isInWatchlist ? 'default' : 'pointer',
                          color: isInWatchlist ? 'var(--accent-blue)' : 'var(--text-primary)',
                          transition: 'all 0.2s ease',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.5rem'
                        }}
                      >
                        {isInWatchlist ? '✓ In Watchlist' : '➕ Watchlist'}
                      </button>
                      <button
                        onClick={() => {
                          if (!isWatched) {
                            markAsWatched(id);
                            setShowShelfModal(false);
                          }
                        }}
                        disabled={isWatched}
                        style={{
                          flex: 1,
                          padding: '0.75rem',
                          background: isWatched ? 'rgba(16, 185, 129, 0.1)' : 'var(--bg-tertiary)',
                          border: `1px solid ${isWatched ? 'rgba(16, 185, 129, 0.3)' : 'var(--border-subtle)'}`,
                          borderRadius: '8px',
                          cursor: isWatched ? 'default' : 'pointer',
                          color: isWatched ? 'var(--accent-green)' : 'var(--text-primary)',
                          transition: 'all 0.2s ease',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.5rem'
                        }}
                      >
                        {isWatched ? '✓ Watched' : '👁️ Watched'}
                      </button>
                    </div>
                  </div>

                  {/* Existing Shelves */}
                  {shelves.length > 0 && (
                    <div style={{ marginBottom: '1rem' }}>
                      <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>
                        Your shelves:
                      </label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '150px', overflowY: 'auto' }}>
                        {shelves.map(shelf => {
                          const isInShelf = shelf.movies?.some(m => m.id === id);
                          return (
                            <button
                              key={shelf.id}
                              className={`shelf-select-btn ${isInShelf ? 'in-shelf' : ''}`}
                              onClick={() => !isInShelf && handleAddToShelf(shelf.id)}
                              disabled={isInShelf}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '0.75rem 1rem',
                                background: isInShelf ? 'rgba(16, 185, 129, 0.1)' : 'var(--bg-tertiary)',
                                border: `1px solid ${isInShelf ? 'rgba(16, 185, 129, 0.3)' : 'var(--border-subtle)'}`,
                                borderRadius: '8px',
                                cursor: isInShelf ? 'default' : 'pointer',
                                color: 'var(--text-primary)',
                                transition: 'all 0.2s ease'
                              }}
                            >
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                📚 {shelf.name}
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                                  ({shelf.movies?.length || 0})
                                </span>
                              </span>
                              {isInShelf && (
                                <span style={{ color: 'var(--accent-green)', fontSize: '0.85rem' }}>✓ Added</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  
                  {/* Inline Create New Shelf */}
                  <div style={{ 
                    borderTop: '1px solid var(--border-subtle)', 
                    paddingTop: '1rem',
                    marginTop: shelves.length > 0 ? '0' : '0.5rem'
                  }}>
                    <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'block' }}>
                      {shelves.length > 0 ? 'Or create new shelf:' : 'Create your first shelf:'}
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <input
                        type="text"
                        placeholder="Shelf name..."
                        value={newShelfName}
                        onChange={(e) => setNewShelfName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleCreateShelfAndAdd()}
                        style={{
                          flex: 1,
                          padding: '0.75rem',
                          borderRadius: '8px',
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-secondary)',
                          color: 'var(--text-primary)'
                        }}
                      />
                      <button
                        className="btn btn-primary"
                        onClick={handleCreateShelfAndAdd}
                        disabled={!newShelfName.trim() || creatingShelf}
                        style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap' }}
                      >
                        {creatingShelf ? '...' : '+ Create & Add'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && movie && (
        <ShareModal movie={movie} onClose={() => setShowShareModal(false)} />
      )}
    </div>
  );
}

// Platform logos with actual brand colors (fallback)
const platformLogos = {
  'Netflix': { color: '#E50914', letter: 'N' },
  'Amazon Prime Video': { color: '#00A8E1', letter: 'P' },
  'Hotstar': { color: '#1F80E0', letter: 'H' },
  'ZEE5': { color: '#8230C6', letter: 'Z' },
  'Disney+': { color: '#113CCF', letter: 'D' },
  'SonyLIV': { color: '#001D42', letter: 'S' },
  'Voot': { color: '#FF5722', letter: 'V' },
  'JioCinema': { color: '#E91E63', letter: 'J' }
};

// Helper function to get platform icons with branded styling
function getPlatformIcon(platform, platformsData = []) {
  // First, check if we have custom iconUrl from platforms data
  const platformInfo = platformsData.find(p => p.name === platform);
  
  if (platformInfo?.iconUrl) {
    return (
      <img 
        src={platformInfo.iconUrl} 
        alt={platform}
        className="platform-icon-img"
        style={{ 
          width: '24px', 
          height: '24px', 
          borderRadius: '4px',
          objectFit: 'cover'
        }}
      />
    );
  }
  
  // Check for custom icon emoji from platforms data
  if (platformInfo?.icon && platformInfo.icon !== '▶️') {
    return (
      <span 
        className="platform-icon"
        style={{ 
          background: platformInfo.color || '#ffd700', 
          color: '#fff',
          padding: '2px 6px',
          borderRadius: '4px',
          fontWeight: 'bold',
          fontSize: '0.75rem',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: '20px'
        }}
      >
        {platformInfo.icon}
      </span>
    );
  }
  
  // Fall back to hardcoded platform logos
  const logo = platformLogos[platform];
  if (logo) {
    return (
      <span 
        className="platform-icon"
        style={{ 
          background: logo.color, 
          color: '#fff',
          padding: '2px 6px',
          borderRadius: '4px',
          fontWeight: 'bold',
          fontSize: '0.75rem',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: '20px'
        }}
      >
        {logo.letter}
      </span>
    );
  }
  
  return <span className="platform-icon">▶️</span>;
}

export default MovieDetail;
