import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../App';
import MovieCard from '../components/MovieCard';
import LocalMovieSearchDialog from '../components/LocalMovieSearchDialog';

function Watchlist() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSearchDialog, setShowSearchDialog] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchWatchlist();
  }, [user, navigate]);

  const fetchWatchlist = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/watchlist');
      setMovies(response.data);
    } catch (err) {
      console.error('Failed to fetch watchlist:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToWatchlist = async (movieId) => {
    await axios.post(`/api/watchlist/${movieId}`);
    fetchWatchlist(); // Refresh the list
  };

  if (!user) return null;

  return (
    <div className="container">
      <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
        <div>
          <h1 style={{ color: 'var(--primary-color)', marginBottom: '0.5rem' }}>
            📋 My Watchlist
          </h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            Movies you want to watch later
          </p>
        </div>
        <button 
          className="btn btn-primary"
          onClick={() => setShowSearchDialog(true)}
          style={{ padding: '0.6rem 1.2rem', whiteSpace: 'nowrap' }}
        >
          ➕ Add Movie
        </button>
      </div>

      {loading ? (
        <div className="loading">
          <div className="loading-spinner"></div>
          <p>Loading watchlist...</p>
        </div>
      ) : movies.length === 0 ? (
        <div className="empty-state">
          <h3>Your watchlist is empty</h3>
          <p>Browse movies and add them to your watchlist!</p>
          <button className="btn btn-primary" onClick={() => navigate('/')}>
            Browse Movies
          </button>
        </div>
      ) : (
        <>
          <p style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }}>
            {movies.length} movie{movies.length !== 1 ? 's' : ''} in your watchlist
          </p>
          <div className="movie-grid">
            {movies.map(movie => (
              <MovieCard key={movie.id} movie={movie} showWatchlistBadge />
            ))}
          </div>
        </>
      )}

      {showSearchDialog && (
        <LocalMovieSearchDialog
          title="Add to Watchlist"
          actionLabel="Add"
          onAdd={handleAddToWatchlist}
          onClose={() => setShowSearchDialog(false)}
          excludeMovieIds={movies.map(m => m.id)}
        />
      )}
    </div>
  );
}

export default Watchlist;
