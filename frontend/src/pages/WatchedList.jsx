import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../App';
import MovieCard from '../components/MovieCard';
import LocalMovieSearchDialog from '../components/LocalMovieSearchDialog';

function WatchedList() {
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
    fetchWatched();
  }, [user, navigate]);

  const fetchWatched = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/watched');
      setMovies(response.data);
    } catch (err) {
      console.error('Failed to fetch watched list:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToWatched = async (movieId) => {
    await axios.post(`/api/watched/${movieId}`);
    fetchWatched(); // Refresh the list
  };

  if (!user) return null;

  return (
    <div className="container">
      <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
        <div>
          <h1 style={{ color: 'var(--primary-color)', marginBottom: '0.5rem' }}>
            ✅ Watched Movies
          </h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            Movies you've already watched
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
          <p>Loading watched movies...</p>
        </div>
      ) : movies.length === 0 ? (
        <div className="empty-state">
          <h3>No watched movies yet</h3>
          <p>Mark movies as watched to track what you've seen!</p>
          <button className="btn btn-primary" onClick={() => navigate('/')}>
            Browse Movies
          </button>
        </div>
      ) : (
        <>
          <p style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }}>
            You've watched {movies.length} movie{movies.length !== 1 ? 's' : ''}
          </p>
          <div className="movie-grid">
            {movies.map(movie => (
              <MovieCard key={movie.id} movie={movie} showWatchedBadge />
            ))}
          </div>
        </>
      )}

      {showSearchDialog && (
        <LocalMovieSearchDialog
          title="Add to Watched"
          actionLabel="Add"
          onAdd={handleAddToWatched}
          onClose={() => setShowSearchDialog(false)}
          excludeMovieIds={movies.map(m => m.id)}
        />
      )}
    </div>
  );
}

export default WatchedList;
