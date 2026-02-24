import { useState, useEffect, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { AuthContext } from '../App';
import LocalMovieSearchDialog from '../components/LocalMovieSearchDialog';

function Favorites() {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  
  const [activeTab, setActiveTab] = useState('movies');
  const [favoriteMovies, setFavoriteMovies] = useState([]);
  const [favoriteActors, setFavoriteActors] = useState([]);
  const [favoriteDirectors, setFavoriteDirectors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showSearchDialog, setShowSearchDialog] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchAllFavorites();
  }, [user, navigate]);

  const fetchAllFavorites = async () => {
    setLoading(true);
    try {
      const [moviesRes, favoritesRes] = await Promise.all([
        axios.get('/api/favorites/movies'),
        axios.get('/api/favorites')
      ]);
      
      setFavoriteMovies(moviesRes.data);
      setFavoriteActors(favoritesRes.data.favoriteActors || []);
      setFavoriteDirectors(favoritesRes.data.favoriteDirectors || []);
    } catch (err) {
      setError('Failed to load favorites');
    } finally {
      setLoading(false);
    }
  };

  const removeMovieFromFavorites = async (movieId) => {
    try {
      await axios.delete(`/api/favorites/movies/${movieId}`);
      setFavoriteMovies(prev => prev.filter(m => m.id !== movieId));
    } catch (err) {
      setError('Failed to remove movie from favorites');
    }
  };

  const removeActorFromFavorites = async (name) => {
    try {
      await axios.delete(`/api/favorites/actors/${encodeURIComponent(name)}`);
      setFavoriteActors(prev => prev.filter(a => a !== name));
    } catch (err) {
      setError('Failed to remove actor from favorites');
    }
  };

  const removeDirectorFromFavorites = async (name) => {
    try {
      await axios.delete(`/api/favorites/directors/${encodeURIComponent(name)}`);
      setFavoriteDirectors(prev => prev.filter(d => d !== name));
    } catch (err) {
      setError('Failed to remove director from favorites');
    }
  };

  const handleAddToFavorites = async (movieId) => {
    await axios.post(`/api/favorites/movies/${movieId}`);
    fetchAllFavorites(); // Refresh the list
  };

  const tabs = [
    { id: 'movies', label: 'Movies', icon: '🎬', count: favoriteMovies.length },
    { id: 'actors', label: 'Actors', icon: '🎭', count: favoriteActors.length },
    { id: 'directors', label: 'Directors', icon: '🎥', count: favoriteDirectors.length }
  ];

  if (loading) {
    return (
      <div className="favorites-page">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Loading your favorites...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="favorites-page">
      <motion.div 
        className="favorites-header"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <div>
          <h1>❤️ My Favorites</h1>
          <p className="favorites-subtitle">Your personal collection of favorites</p>
        </div>
        {activeTab === 'movies' && (
          <button 
            className="btn btn-primary"
            onClick={() => setShowSearchDialog(true)}
            style={{ padding: '0.6rem 1.2rem', whiteSpace: 'nowrap' }}
          >
            ➕ Add Movie
          </button>
        )}
      </motion.div>

      {error && <div className="error-message">{error}</div>}

      <div className="favorites-tabs">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`favorites-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <span className="tab-icon">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
            <span className="tab-count">{tab.count}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.3 }}
          className="favorites-content"
        >
          {activeTab === 'movies' && (
            <div className="favorites-section">
              {favoriteMovies.length === 0 ? (
                <div className="favorites-empty">
                  <span className="empty-icon">🎬</span>
                  <h3>No favorite movies yet</h3>
                  <p>Start adding movies to your favorites by clicking the heart icon on any movie!</p>
                  <Link to="/discover" className="btn-primary">Discover Movies</Link>
                </div>
              ) : (
                <div className="favorites-grid">
                  {favoriteMovies.map((movie, index) => (
                    <motion.div
                      key={movie.id}
                      className="favorite-movie-card"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.05 }}
                      whileHover={{ y: -8 }}
                    >
                      <Link to={`/movie/${movie.id}`} className="movie-link">
                        <div className="movie-poster">
                          <img 
                            src={movie.poster || '/placeholder-poster.jpg'} 
                            alt={movie.title}
                            style={{
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover'
                            }}
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = '/placeholder-poster.jpg';
                            }}
                          />
                          <div className="movie-overlay">
                            <span className="movie-rating">⭐ {movie.rating ? Number(movie.rating).toFixed(1) : 'N/A'}</span>
                          </div>
                        </div>
                        <div className="movie-info">
                          <h3 className="movie-title">{movie.title}</h3>
                          <p className="movie-year">{movie.year}</p>
                        </div>
                      </Link>
                      <button 
                        className="remove-favorite-btn"
                        onClick={() => removeMovieFromFavorites(movie.id)}
                        title="Remove from favorites"
                      >
                        ❌
                      </button>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'actors' && (
            <div className="favorites-section">
              {favoriteActors.length === 0 ? (
                <div className="favorites-empty">
                  <span className="empty-icon">🎭</span>
                  <h3>No favorite actors yet</h3>
                  <p>Add your favorite actors from the Discovery page!</p>
                  <Link to="/discover" className="btn-primary">Discover Actors</Link>
                </div>
              ) : (
                <div className="favorites-people-grid">
                  {favoriteActors.map((actor, index) => (
                    <motion.div
                      key={actor}
                      className="favorite-person-card"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.05 }}
                      whileHover={{ y: -5 }}
                    >
                      <div className="person-avatar">
                        <span>{actor.charAt(0)}</span>
                      </div>
                      <div className="person-info">
                        <h3>{actor}</h3>
                        <span className="person-role">Actor</span>
                      </div>
                      <button 
                        className="remove-favorite-btn"
                        onClick={() => removeActorFromFavorites(actor)}
                        title="Remove from favorites"
                      >
                        ❌
                      </button>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'directors' && (
            <div className="favorites-section">
              {favoriteDirectors.length === 0 ? (
                <div className="favorites-empty">
                  <span className="empty-icon">🎥</span>
                  <h3>No favorite directors yet</h3>
                  <p>Add your favorite directors from the Discovery page!</p>
                  <Link to="/discover" className="btn-primary">Discover Directors</Link>
                </div>
              ) : (
                <div className="favorites-people-grid">
                  {favoriteDirectors.map((director, index) => (
                    <motion.div
                      key={director}
                      className="favorite-person-card"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.05 }}
                      whileHover={{ y: -5 }}
                    >
                      <div className="person-avatar director">
                        <span>{director.charAt(0)}</span>
                      </div>
                      <div className="person-info">
                        <h3>{director}</h3>
                        <span className="person-role">Director</span>
                      </div>
                      <button 
                        className="remove-favorite-btn"
                        onClick={() => removeDirectorFromFavorites(director)}
                        title="Remove from favorites"
                      >
                        ❌
                      </button>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="favorites-stats">
        <div className="stat-item">
          <span className="stat-value">{favoriteMovies.length + favoriteActors.length + favoriteDirectors.length}</span>
          <span className="stat-label">Total Favorites</span>
        </div>
        <div className="stat-item">
          <span className="stat-value">{favoriteMovies.length}</span>
          <span className="stat-label">Movies</span>
        </div>
        <div className="stat-item">
          <span className="stat-value">{favoriteActors.length}</span>
          <span className="stat-label">Actors</span>
        </div>
        <div className="stat-item">
          <span className="stat-value">{favoriteDirectors.length}</span>
          <span className="stat-label">Directors</span>
        </div>
      </div>

      {showSearchDialog && (
        <LocalMovieSearchDialog
          title="Add to Favorites"
          actionLabel="Add"
          onAdd={handleAddToFavorites}
          onClose={() => setShowSearchDialog(false)}
          excludeMovieIds={favoriteMovies.map(m => m.id)}
        />
      )}
    </div>
  );
}

export default Favorites;
