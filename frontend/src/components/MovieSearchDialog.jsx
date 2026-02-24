import { useState } from 'react';
import axios from 'axios';

function MovieSearchDialog({ onClose, onAdd, title = "Add Movie", actionLabel = "Add" }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [addingMovieId, setAddingMovieId] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setLoading(true);
    setError('');
    
    try {
      const response = await axios.get('/api/omdb/search', {
        params: { query: searchQuery }
      });
      
      if (response.data && response.data.length > 0) {
        setSearchResults(response.data);
      } else {
        setSearchResults([]);
        setError('No movies found');
      }
    } catch (err) {
      console.error('Search error:', err);
      setError('Failed to search movies');
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddMovie = async (omdbMovie) => {
    setAddingMovieId(omdbMovie.imdbID);
    setError('');
    
    try {
      // First import the movie to ensure it exists in our database
      const importResponse = await axios.post('/api/omdb/import', {
        imdbId: omdbMovie.imdbID
      });
      
      const movieId = importResponse.data.id;
      
      // Then call the onAdd callback with the movie ID
      await onAdd(movieId);
      
      // Close the dialog on success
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

        {/* Search Form */}
        <form onSubmit={handleSearch} style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for a movie..."
              className="input"
              style={{ flex: 1 }}
              autoFocus
            />
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={loading || !searchQuery.trim()}
            >
              {loading ? '🔍 Searching...' : '🔍 Search'}
            </button>
          </div>
        </form>

        {error && (
          <div className="error-message" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        {/* Search Results */}
        <div style={{ flex: 1, overflowY: 'auto', minHeight: '300px' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <div className="loading-spinner"></div>
              <p>Searching...</p>
            </div>
          ) : searchResults.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              <p>Search for movies to add</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {searchResults.map(movie => (
                <div 
                  key={movie.imdbID}
                  className="search-result-item"
                  style={{
                    display: 'flex',
                    gap: '1rem',
                    padding: '0.75rem',
                    backgroundColor: 'var(--card-bg)',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    alignItems: 'center'
                  }}
                >
                  <img
                    src={movie.Poster !== 'N/A' ? movie.Poster : 'https://via.placeholder.com/60x90?text=No+Poster'}
                    alt={movie.Title}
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
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 style={{ margin: 0, fontSize: '1rem', marginBottom: '0.25rem' }}>
                      {movie.Title}
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {movie.Year} • {movie.Type}
                    </p>
                  </div>
                  <button
                    className="btn btn-primary"
                    onClick={() => handleAddMovie(movie)}
                    disabled={addingMovieId === movie.imdbID}
                    style={{ flexShrink: 0 }}
                  >
                    {addingMovieId === movie.imdbID ? '⏳ Adding...' : `➕ ${actionLabel}`}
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

export default MovieSearchDialog;
