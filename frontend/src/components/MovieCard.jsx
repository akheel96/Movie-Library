import { useNavigate } from 'react-router-dom';
import { useContext, memo } from 'react';
import { AuthContext } from '../App';

// CSS-only animations for better performance
const MovieCard = memo(function MovieCard({ movie, showWatchlistBadge, showWatchedBadge, showFavoriteButton = false }) {
  const navigate = useNavigate();
  const { isInWatchlist, isWatched, user, addToWatchlist, markAsWatched, addToFavorites, removeFromFavorites, isFavorite } = useContext(AuthContext);

  // Guard against undefined movie
  if (!movie || !movie.id) {
    return null;
  }

  const inWatchlist = user && isInWatchlist(movie.id);
  const watched = user && isWatched(movie.id);
  const inFavorites = user && isFavorite(movie.id);
  const imdbRating = Number(movie.imdbRating) || Number(movie.rating) || 0;
  const userRating = Number(movie.userRating) || 0;

  const handleQuickAction = async (e, action) => {
    e.stopPropagation();
    try {
      if (action === 'watchlist') {
        await addToWatchlist(movie.id);
      } else if (action === 'watched') {
        await markAsWatched(movie.id);
      } else if (action === 'favorite') {
        if (inFavorites) {
          await removeFromFavorites(movie.id);
        } else {
          await addToFavorites(movie.id);
        }
      }
    } catch (error) {
      console.error('Action failed:', error);
    }
  };

  return (
    <div 
      className="movie-card"
      onClick={() => navigate(`/movie/${movie.id}`)}
    >
      <div className="movie-poster-container">
        <img 
          src={movie.poster} 
          alt={movie.title} 
          className="movie-poster"
          loading="lazy"
          onError={(e) => {
            e.target.src = 'https://via.placeholder.com/300x450?text=No+Poster';
          }}
        />
        
        {/* Favorite Heart Button */}
        {user && showFavoriteButton && (
          <button
            className="favorite-heart-btn"
            onClick={(e) => handleQuickAction(e, 'favorite')}
            style={{
              position: 'absolute',
              top: '8px',
              right: '8px',
              background: inFavorites ? 'rgba(220, 20, 60, 0.9)' : 'rgba(0, 0, 0, 0.7)',
              border: 'none',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              fontSize: '1.2rem',
              transition: 'all 0.2s ease',
              zIndex: 10
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.1)';
              if (!inFavorites) {
                e.currentTarget.style.background = 'rgba(220, 20, 60, 0.9)';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
              if (!inFavorites) {
                e.currentTarget.style.background = 'rgba(0, 0, 0, 0.7)';
              }
            }}
            title={inFavorites ? "Remove from Favorites" : "Add to Favorites"}
          >
            {inFavorites ? '❤️' : '🤍'}
          </button>
        )}
        
        {/* Hover Overlay - using CSS for animations */}
        <div className="movie-poster-overlay">
          {user && (
            <div className="movie-overlay-actions">
              {!inWatchlist && !watched && (
                <button 
                  className="btn btn-sm btn-secondary"
                  onClick={(e) => handleQuickAction(e, 'watchlist')}
                >
                  + Watchlist
                </button>
              )}
              {!watched && (
                <button 
                  className="btn btn-sm btn-primary"
                  onClick={(e) => handleQuickAction(e, 'watched')}
                >
                  ✓ Watched
                </button>
              )}
            </div>
          )}
        </div>
        
        {/* Badges */}
        <div className="movie-badges">
          {(showWatchlistBadge || inWatchlist) && !watched && (
            <span className="movie-badge new-badge">✦ Watchlist</span>
          )}
          {(showWatchedBadge || watched) && (
            <span className="movie-badge watched-badge">✓ Watched</span>
          )}
          {movie.imdbID && (
            <span className="movie-badge imdb-badge">IMDb</span>
          )}
        </div>
      </div>
      
      <div className="movie-info">
        <h3 className="movie-title" title={movie.title}>{movie.title}</h3>
        <div className="movie-meta">
          <span className="movie-year">{movie.year}</span>
          <span>•</span>
          <span>{movie.language}</span>
        </div>
        <div className="dual-rating-badge">
          <span className="rating-badge imdb" title="IMDB Rating">
            ⭐ {imdbRating.toFixed(1)}
          </span>
          {userRating > 0 && (
            <span className="rating-badge user" title={`User Rating (${movie.reviewCount || 0} reviews)`}>
              👤 {userRating.toFixed(1)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

export default MovieCard;
