import { useState, useEffect } from 'react';
import axios from 'axios';

function LocalMovieSearchDialog({ onClose, onAdd, title = "Add Movie", actionLabel = "Add", excludeMovieIds = [] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [allMovies, setAllMovies] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addingMovieId, setAddingMovieId] = useState(null);

  // Load all movies on mount
  useEffect(() => {
    fetchAllMovies();
  }, []);

  // Live search as user types
  useEffect(() => {
    // Filter out excluded movies
    const availableMovies = allMovies.filter(movie => !excludeMovieIds.includes(movie.id));
    
    if (searchQuery.trim() === '') {
      setSearchResults(availableMovies);
    } else {
      const filtered = availableMovies.filter(movie => 
        movie.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        movie.year?.toString().includes(searchQuery) ||
        movie.language?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        movie.genre?.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setSearchResults(filtered);
    }
  }, [searchQuery, allMovies, excludeMovieIds]);

  const fetchAllMovies = async () => {
    setLoading(true);
    setError('');
    
    try {
      const response = await axios.get('/api/movies');
      setAllMovies(response.data || []);
      setSearchResults(response.data || []);
    } catch (err) {
      console.error('Failed to load movies:', err);
      setError('Failed to load movies');
      setAllMovies([]);
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddMovie = async (movie) => {
    setAddingMovieId(movie.id);
    setError('');
    
    try {
      await onAdd(movie.id);
      onClose();
    } catch (err) {
      console.error('Add movie error:', err);
      setError(err.response?.data?.message || 'Failed to add movie');
    } finally {
      setAddingMovieId(null);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '700px', maxHeight: '80vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <button className="modal-close" onClick={onClose}>×</button>
        
        <h2 style={{ marginBottom: '1rem' }}>{title}</h2>

        {/* Search Input */}
        <div style={{ marginBottom: '1.5rem' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your movie library..."
            className="input"
            style={{ width: '100%', padding: '0.75rem 1rem' }}
            autoFocus
          />
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
            Showing {searchResults.length} of {allMovies.length - excludeMovieIds.length} available movies
            {excludeMovieIds.length > 0 && ` (${excludeMovieIds.length} already added)`}
          </p>
        </div>

        {error && (
          <div className="error-message" style={{ marginBottom: '1rem', padding: '0.75rem' }}>
            {error}
          </div>
        )}

        {/* Search Results */}
        <div style={{ flex: 1, overflowY: 'auto', minHeight: '300px' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
              <div className="loading-spinner"></div>
              <p style={{ marginTop: '1rem' }}>Loading movies...</p>
            </div>
          ) : searchResults.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-secondary)' }}>
              <p>No movies found</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {searchResults.map(movie => (
                <div 
                  key={movie.id}
                  className="search-result-item"
                  style={{
                    display: 'flex',
                    gap: '1rem',
                    padding: '1rem',
                    backgroundColor: 'var(--card-bg)',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    alignItems: 'center',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--hover-bg)';
                    e.currentTarget.style.borderColor = 'var(--primary-color)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--card-bg)';
                    e.currentTarget.style.borderColor = 'var(--border-color)';
                  }}
                >
                  <img
                    src={movie.poster}
                    alt={movie.title}
                    style={{
                      width: '60px',
                      height: '90px',
                      objectFit: 'cover',
                      borderRadius: '4px',
                      flexShrink: 0
                    }}
                    onError={(e) => {
                      e.target.src = 'https://via.placeholder.com/60x90?text=No+Poster';
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0, paddingRight: '1rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1rem', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>
                      {movie.title}
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {movie.year} • {movie.language}
                      {movie.imdbRating && ` • ⭐ ${Number(movie.imdbRating).toFixed(1)}`}
                    </p>
                  </div>
                  <button
                    className="btn btn-primary"
                    onClick={() => handleAddMovie(movie)}
                    disabled={addingMovieId === movie.id}
                    style={{ 
                      flexShrink: 0,
                      padding: '0.6rem 1.2rem',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {addingMovieId === movie.id ? '⏳ Adding...' : `➕ ${actionLabel}`}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default LocalMovieSearchDialog;
