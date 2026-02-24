import { useState, useEffect, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../App';
import MovieCard from '../components/MovieCard';
import LocalMovieSearchDialog from '../components/LocalMovieSearchDialog';
import { motion, AnimatePresence } from 'framer-motion';

function Discovery() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('collections');
  const [smartCollections, setSmartCollections] = useState({});
  const [recommendations, setRecommendations] = useState([]);
  const [shelves, setShelves] = useState([]);
  const [favorites, setFavorites] = useState({ movies: [], actors: [], directors: [] });
  const [favoritesTab, setFavoritesTab] = useState('movies');
  const [socialFeed, setSocialFeed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showShelfModal, setShowShelfModal] = useState(false);
  const [shelfForm, setShelfForm] = useState({ name: '', description: '' });
  const [selectedCollection, setSelectedCollection] = useState(null);
  const [newFavorite, setNewFavorite] = useState('');
  
  // Shelf detail modal state
  const [selectedShelf, setSelectedShelf] = useState(null);
  const [showShelfDetailModal, setShowShelfDetailModal] = useState(false);
  const [showShelfSearchDialog, setShowShelfSearchDialog] = useState(false);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      // Fetch smart collections (public)
      const collectionsRes = await axios.get('http://localhost:5000/api/collections/smart');
      setSmartCollections(collectionsRes.data);

      if (user) {
        // Fetch personalized recommendations
        const recsRes = await axios.get('http://localhost:5000/api/recommendations', { headers });
        setRecommendations(recsRes.data);

        // Fetch user shelves
        const shelvesRes = await axios.get('http://localhost:5000/api/shelves', { headers });
        setShelves(shelvesRes.data);

        // Fetch favorites (actors/directors and movies)
        const [favsRes, favMoviesRes] = await Promise.all([
          axios.get('http://localhost:5000/api/favorites', { headers }),
          axios.get('http://localhost:5000/api/favorites/movies', { headers })
        ]);
        setFavorites({
          movies: favMoviesRes.data || [],
          actors: favsRes.data?.favoriteActors || [],
          directors: favsRes.data?.favoriteDirectors || []
        });

        // Fetch social feed
        const feedRes = await axios.get('http://localhost:5000/api/social/feed', { headers });
        setSocialFeed(feedRes.data);
      }
    } catch (error) {
      console.error('Failed to fetch discovery data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateShelf = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.post('http://localhost:5000/api/shelves', shelfForm, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setShowShelfModal(false);
      setShelfForm({ name: '', description: '' });
      fetchData();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to create shelf');
    }
  };

  const handleDeleteShelf = async (shelfId) => {
    if (!confirm('Delete this shelf?')) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`http://localhost:5000/api/shelves/${shelfId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchData();
    } catch (error) {
      alert('Failed to delete shelf');
    }
  };

  const handleOpenShelf = (shelf) => {
    setSelectedShelf(shelf);
    setShowShelfDetailModal(true);
  };

  const handleAddMovieToShelf = async (movieId) => {
    if (!selectedShelf) return;
    try {
      const token = localStorage.getItem('token');
      await axios.post(`http://localhost:5000/api/shelves/${selectedShelf.id}/movies/${movieId}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Refresh data to update the shelf
      fetchData();
      // Update selected shelf to show the new movie immediately
      const shelvesRes = await axios.get('http://localhost:5000/api/shelves', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const updatedShelf = shelvesRes.data.find(s => s.id === selectedShelf.id);
      if (updatedShelf) {
        setSelectedShelf(updatedShelf);
      }
    } catch (error) {
      throw error; // Let the dialog handle the error
    }
  };

  const handleAddFavorite = async (type) => {
    if (!newFavorite.trim()) return;
    try {
      const token = localStorage.getItem('token');
      await axios.post(`http://localhost:5000/api/favorites/${type}`, 
        { name: newFavorite },
        { headers: { Authorization: `Bearer ${token}` }}
      );
      setNewFavorite('');
      fetchData();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to add favorite');
    }
  };

  const handleRemoveFavorite = async (type, name) => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`http://localhost:5000/api/favorites/${type}/${encodeURIComponent(name)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchData();
    } catch (error) {
      alert('Failed to remove favorite');
    }
  };

  const formatTimeAgo = (dateString) => {
    if (!dateString) return 'Recently';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Recently';
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    
    if (diff < 0) return 'Just now';
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  const collectionMeta = {
    topRated: { icon: '⭐', name: 'Top Rated', description: 'Highest rated movies' },
    newReleases: { icon: '🆕', name: 'New Releases', description: 'Recently added to collection' },
    trending: { icon: '🔥', name: 'Trending', description: 'Most viewed this week' },
    userFavorites: { icon: '❤️', name: 'Community Favorites', description: 'Most loved by users' }
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading">Loading discovery...</div>
      </div>
    );
  }

  return (
    <motion.div 
      className="container discovery-page"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <motion.div 
        className="discovery-header"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h1>🔮 Discover Movies</h1>
        <p>Explore curated collections, get personalized recommendations, and manage your watchlists</p>
      </motion.div>

      {/* Navigation Tabs */}
      <motion.div 
        className="admin-tabs" 
        style={{ marginBottom: '2rem' }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <motion.button 
          className={`tab-btn ${activeSection === 'collections' ? 'active' : ''}`}
          onClick={() => setActiveSection('collections')}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          🎬 Collections
        </motion.button>
        {user && (
          <>
            <motion.button 
              className={`tab-btn ${activeSection === 'recommendations' ? 'active' : ''}`}
              onClick={() => setActiveSection('recommendations')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              ✨ For You
            </motion.button>
            <motion.button 
              className={`tab-btn ${activeSection === 'shelves' ? 'active' : ''}`}
              onClick={() => setActiveSection('shelves')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              📚 My Shelves
            </motion.button>
            <motion.button 
              className={`tab-btn ${activeSection === 'favorites' ? 'active' : ''}`}
              onClick={() => setActiveSection('favorites')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              ❤️ Favorites
            </motion.button>
            <motion.button 
              className={`tab-btn ${activeSection === 'social' ? 'active' : ''}`}
              onClick={() => setActiveSection('social')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              🌐 Activity
            </motion.button>
          </>
        )}
      </motion.div>

      {/* Smart Collections */}
      <AnimatePresence mode="wait">
      {activeSection === 'collections' && (
        <motion.div
          key="collections"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
          transition={{ duration: 0.3 }}
        >
          {!selectedCollection ? (
            <div className="smart-collections">
              {Object.entries(smartCollections).map(([key, movies], index) => (
                <motion.div 
                  key={key} 
                  className="collection-card"
                  onClick={() => setSelectedCollection({ key, ...collectionMeta[key], movies })}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: index * 0.1 }}
                  whileHover={{ scale: 1.03, y: -5 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className="collection-icon">{collectionMeta[key]?.icon}</div>
                  <h3>{collectionMeta[key]?.name}</h3>
                  <p>{collectionMeta[key]?.description}</p>
                  <div className="collection-count">🎥 {movies.length} movies</div>
                </motion.div>
              ))}
            </div>
          ) : (
            <motion.div 
              className="collection-detail"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
            >
              <motion.button 
                className="btn btn-secondary" 
                onClick={() => setSelectedCollection(null)}
                style={{ marginBottom: '1.5rem' }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                ← Back to Collections
              </motion.button>
              <h2>{selectedCollection.icon} {selectedCollection.name}</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                {selectedCollection.description}
              </p>
              <div className="movie-grid">
                {selectedCollection.movies.map((movie, index) => (
                  <MovieCard key={movie.id} movie={movie} index={index} />
                ))}
              </div>
            </motion.div>
          )}
        </motion.div>
      )}
      </AnimatePresence>

      {/* Personalized Recommendations */}
      {activeSection === 'recommendations' && user && (
        <div className="recommendations-section">
          <h2>🎯 Recommended For You</h2>
          {recommendations.length > 0 ? (
            <div className="movie-grid">
              {recommendations.map(movie => (
                <MovieCard key={movie.id} movie={movie} />
              ))}
            </div>
          ) : (
            <div className="no-reviews">
              <p>No recommendations yet!</p>
              <p>Start by rating some movies and adding your favorite actors/directors.</p>
              <Link to="/" className="btn btn-primary">Browse Movies</Link>
            </div>
          )}
        </div>
      )}

      {/* User Shelves */}
      {activeSection === 'shelves' && user && (
        <div className="shelves-section">
          <div className="shelves-header">
            <h2>📚 My Shelves</h2>
            <button className="btn btn-primary" onClick={() => setShowShelfModal(true)}>
              + Create Shelf
            </button>
          </div>
          
          {shelves.length > 0 ? (
            <div className="shelves-grid">
              {shelves.map((shelf, index) => (
                <motion.div 
                  key={shelf.id} 
                  className="shelf-tile"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  onClick={() => handleOpenShelf(shelf)}
                >
                  <div className="shelf-tile-header">
                    <span className="shelf-tile-name">📚 {shelf.name}</span>
                    <span className="shelf-tile-count">{shelf.movies?.length || 0} movies</span>
                  </div>
                  
                  {shelf.description && (
                    <p className="shelf-tile-description">{shelf.description}</p>
                  )}
                  
                  {shelf.movies && shelf.movies.length > 0 ? (
                    <div className="shelf-tile-preview">
                      {shelf.movies.slice(0, 4).map(movie => (
                        <img 
                          key={movie.id}
                          src={movie.poster} 
                          alt={movie.title}
                          className="shelf-preview-poster"
                          onError={(e) => { e.target.src = 'https://via.placeholder.com/60x90?text=No'; }}
                        />
                      ))}
                      {shelf.movies.length > 4 && (
                        <div className="shelf-preview-more">+{shelf.movies.length - 4}</div>
                      )}
                    </div>
                  ) : (
                    <div className="shelf-tile-empty">
                      <span>📽️</span>
                      <p>No movies added yet</p>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="no-reviews">
              <p>No shelves yet!</p>
              <p>Create custom shelves like "Weekend Movies", "Family Favorites", etc.</p>
              <button className="btn btn-primary" onClick={() => setShowShelfModal(true)}>
                Create Your First Shelf
              </button>
            </div>
          )}
        </div>
      )}

      {/* Favorites */}
      {activeSection === 'favorites' && user && (
        <div className="favorites-section">
          <h2>❤️ My Favorites</h2>
          
          <div className="favorites-tabs">
            <button 
              className={`tab-btn ${favoritesTab === 'movies' ? 'active' : ''}`}
              onClick={() => setFavoritesTab('movies')}
            >
              Movies
            </button>
            <button 
              className={`tab-btn ${favoritesTab === 'actors' ? 'active' : ''}`}
              onClick={() => setFavoritesTab('actors')}
            >
              Actors
            </button>
            <button 
              className={`tab-btn ${favoritesTab === 'directors' ? 'active' : ''}`}
              onClick={() => setFavoritesTab('directors')}
            >
              Directors
            </button>
          </div>

          {favoritesTab === 'movies' ? (
            <div className="movies-grid">
              {(favorites?.movies || []).length > 0 ? (
                favorites.movies.map((movie) => (
                  <MovieCard key={movie.id} movie={movie} />
                ))
              ) : (
                <p style={{ color: 'var(--text-secondary)', gridColumn: '1 / -1' }}>
                  No favorite movies yet. Click the heart icon on any movie to add it!
                </p>
              )}
            </div>
          ) : (
            <div style={{ 
              textAlign: 'center', 
              padding: '3rem 2rem',
              background: 'var(--bg-glass)',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border-subtle)'
            }}>
              <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>🚧</span>
              <h3 style={{ color: 'var(--accent-gold)', marginBottom: '0.5rem' }}>Coming Soon</h3>
              <p style={{ color: 'var(--text-secondary)' }}>
                Favorite {favoritesTab} feature is under development
              </p>
            </div>
          )}
        </div>
      )}

      {/* Social Feed */}
      {activeSection === 'social' && user && (
        <div className="social-feed">
          <h2>📢 Activity Feed</h2>
          {socialFeed.length > 0 ? (
            socialFeed.map((activity, idx) => (
              <div key={idx} className="activity-item">
                <div className="activity-avatar">
                  {activity.username?.charAt(0).toUpperCase()}
                </div>
                <div className="activity-content">
                  <p>
                    <strong>{activity.username}</strong>
                    {activity.type === 'review' && (
                      <> rated <Link to={`/movie/${activity.movieId}`}>{activity.movieTitle}</Link> ⭐ {activity.rating}</>
                    )}
                    {activity.type === 'favorite' && (
                      <> added <Link to={`/movie/${activity.movieId}`}>{activity.movieTitle}</Link> to favorites</>
                    )}
                    {activity.type === 'shelf' && (
                      <> added <Link to={`/movie/${activity.movieId}`}>{activity.movieTitle}</Link> to "{activity.shelfName}"</>
                    )}
                  </p>
                  <div className="activity-time">{formatTimeAgo(activity.timestamp)}</div>
                </div>
              </div>
            ))
          ) : (
            <div className="no-reviews">
              <p>No activity yet!</p>
              <p>Follow other users to see their activity here.</p>
            </div>
          )}
        </div>
      )}

      {/* Not logged in message */}
      {!user && activeSection !== 'collections' && (
        <div className="no-reviews">
          <p>Please log in to access this feature</p>
          <Link to="/login" className="btn btn-primary">Login</Link>
        </div>
      )}

      {/* Create Shelf Modal */}
      {showShelfModal && (
        <div className="modal-overlay" onClick={() => setShowShelfModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '450px' }}>
            <div className="modal-header">
              <h2>Create New Shelf</h2>
              <button className="modal-close" onClick={() => setShowShelfModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateShelf}>
              <div className="form-group">
                <label>Shelf Name *</label>
                <input
                  type="text"
                  value={shelfForm.name}
                  onChange={(e) => setShelfForm({...shelfForm, name: e.target.value})}
                  placeholder="e.g., Weekend Movies, Family Favorites"
                  required
                />
              </div>
              <div className="form-group">
                <label>Description (optional)</label>
                <textarea
                  value={shelfForm.description}
                  onChange={(e) => setShelfForm({...shelfForm, description: e.target.value})}
                  placeholder="What's this shelf for?"
                  rows={3}
                />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowShelfModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Shelf
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shelf Detail Modal */}
      <AnimatePresence>
        {showShelfDetailModal && selectedShelf && (
          <motion.div 
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowShelfDetailModal(false)}
          >
            <motion.div 
              className="modal-content shelf-detail-modal"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <div>
                  <h2>📚 {selectedShelf.name}</h2>
                  {selectedShelf.description && (
                    <p className="shelf-modal-description">{selectedShelf.description}</p>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button 
                    className="btn btn-primary"
                    onClick={() => setShowShelfSearchDialog(true)}
                    style={{ padding: '0.6rem 1.2rem', whiteSpace: 'nowrap' }}
                  >
                    ➕ Add Movie
                  </button>
                  <button className="modal-close" onClick={() => setShowShelfDetailModal(false)}>×</button>
                </div>
              </div>
              
              <div className="modal-body shelf-detail-body">
                {selectedShelf.movies && selectedShelf.movies.length > 0 ? (
                  <div className="shelf-movies-grid">
                    {selectedShelf.movies.map((movie, index) => (
                      <motion.div
                        key={movie.id}
                        className="shelf-movie-item"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <Link to={`/movie/${movie.id}`} onClick={() => setShowShelfDetailModal(false)}>
                          <img 
                            src={movie.poster} 
                            alt={movie.title}
                            onError={(e) => { e.target.src = 'https://via.placeholder.com/150x225?text=No+Poster'; }}
                          />
                          <div className="shelf-movie-item-info">
                            <h4>{movie.title}</h4>
                            <span>{movie.year}</span>
                          </div>
                        </Link>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="shelf-empty-state">
                    <span>📽️</span>
                    <h3>No movies in this shelf yet</h3>
                    <p>Click "Add Movie" above to search and add movies to this shelf</p>
                    <Link to="/" className="btn btn-primary" onClick={() => setShowShelfDetailModal(false)}>
                      Browse Movies
                    </Link>
                  </div>
                )}
              </div>
              
              <div className="modal-footer">
                <span className="shelf-movie-count">
                  {selectedShelf.movies?.length || 0} movies in this shelf
                </span>
                <button 
                  className="btn btn-danger"
                  onClick={() => {
                    handleDeleteShelf(selectedShelf.id);
                    setShowShelfDetailModal(false);
                  }}
                >
                  Delete Shelf
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {showShelfSearchDialog && selectedShelf && (
          <LocalMovieSearchDialog
            title={`Add Movie to ${selectedShelf.name}`}
            actionLabel="Add"
            onAdd={handleAddMovieToShelf}
            onClose={() => setShowShelfSearchDialog(false)}
            excludeMovieIds={selectedShelf.movies?.map(m => m.id) || []}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default Discovery;
