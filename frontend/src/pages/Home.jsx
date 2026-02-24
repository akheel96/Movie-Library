import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import MovieCard from '../components/MovieCard';
import { motion, AnimatePresence } from 'framer-motion';

function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filters - initialize from URL params
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [genre, setGenre] = useState(searchParams.get('genre') || '');
  const [language, setLanguage] = useState(searchParams.get('language') || '');
  const [year, setYear] = useState(searchParams.get('year') || '');
  const [minRating, setMinRating] = useState(searchParams.get('rating') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || '');
  
  // Filter options
  const [genres, setGenres] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [years, setYears] = useState([]);

  useEffect(() => {
    fetchFilterOptions();
  }, []);

  // Update URL when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (genre) params.set('genre', genre);
    if (language) params.set('language', language);
    if (year) params.set('year', year);
    if (minRating) params.set('rating', minRating);
    if (sortBy) params.set('sort', sortBy);
    if (search) params.set('search', search);
    setSearchParams(params, { replace: true });
  }, [genre, language, year, minRating, sortBy, search]);

  useEffect(() => {
    fetchMovies();
  }, [search, genre, language, year, minRating, sortBy]);

  const fetchFilterOptions = async () => {
    try {
      const [genresRes, languagesRes, yearsRes] = await Promise.all([
        axios.get('/api/genres'),
        axios.get('/api/languages'),
        axios.get('/api/years')
      ]);
      setGenres(genresRes.data);
      setLanguages(languagesRes.data);
      setYears(yearsRes.data);
    } catch (err) {
      console.error('Failed to fetch filter options:', err);
    }
  };

  const fetchMovies = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (genre) params.append('genre', genre);
      if (language) params.append('language', language);
      if (year) params.append('year', year);
      if (minRating) params.append('minRating', minRating);
      if (sortBy) params.append('sortBy', sortBy);

      const response = await axios.get(`/api/movies?${params.toString()}`);
      setMovies(response.data);
      setError('');
    } catch (err) {
      setError('Failed to fetch movies');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setGenre('');
    setLanguage('');
    setYear('');
    setMinRating('');
    setSortBy('');
  };

  const hasActiveFilters = search || genre || language || year || minRating || sortBy;

  return (
    <div>
      {/* Premium Hero Section */}
      <section className="hero">
        <motion.h1 
          className="hero-title"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}
        >
          Discover 
          <span>Indian Cinema</span>
        </motion.h1>
        <motion.p 
          className="hero-subtitle"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
        >
          Explore the best of Bollywood, Tollywood, Kollywood & more. 
          Find where to stream your favorite movies with our comprehensive library.
        </motion.p>
      </section>

      <div className="container">
        {/* Search Section */}
        <motion.div 
          className="search-section"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <div className="search-bar">
            <input
              type="text"
              placeholder="Search movies, actors, directors..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          
          {/* Filters */}
          <div className="filters">
            <select 
              className="filter-btn"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              style={{ cursor: 'pointer', minWidth: '140px' }}
            >
              <option value="">🎭 All Genres</option>
              {genres.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>

            <select 
              className="filter-btn"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              style={{ cursor: 'pointer', minWidth: '140px' }}
            >
              <option value="">🌐 All Languages</option>
              {languages.map(l => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>

            <select 
              className="filter-btn"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              style={{ cursor: 'pointer', minWidth: '120px' }}
            >
              <option value="">📅 All Years</option>
              {years.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>

            <select 
              className="filter-btn"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              style={{ cursor: 'pointer', minWidth: '120px' }}
            >
              <option value="">⭐ Rating</option>
              <option value="9">9+ Stars</option>
              <option value="8">8+ Stars</option>
              <option value="7">7+ Stars</option>
              <option value="6">6+ Stars</option>
              <option value="5">5+ Stars</option>
            </select>

            <select 
              className="filter-btn"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{ cursor: 'pointer', minWidth: '140px' }}
            >
              <option value="">🔄 Sort By</option>
              <option value="rating">Rating (High→Low)</option>
              <option value="rating_asc">Rating (Low→High)</option>
              <option value="year">Year (Newest)</option>
              <option value="year_asc">Year (Oldest)</option>
              <option value="title">Title (A-Z)</option>
              <option value="title_desc">Title (Z-A)</option>
            </select>

            <AnimatePresence>
              {hasActiveFilters && (
                <motion.button 
                  className="btn btn-secondary"
                  onClick={clearFilters}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  ✕ Clear
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {error && (
          <motion.div 
            className="error-message"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {error}
          </motion.div>
        )}

        {loading ? (
          <div className="loading">
            <motion.div 
              className="loading-spinner"
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            />
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              Loading amazing movies...
            </motion.p>
          </div>
        ) : movies.length === 0 ? (
          <motion.div 
            className="empty-state"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <div className="empty-state-icon">🎬</div>
            <h3>No movies found</h3>
            <p>Try adjusting your search or filters</p>
            {hasActiveFilters && (
              <motion.button 
                className="btn btn-primary"
                onClick={clearFilters}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                Clear All Filters
              </motion.button>
            )}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <motion.p 
              style={{ 
                marginBottom: '1.5rem', 
                color: 'var(--text-secondary)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <span style={{ 
                background: 'var(--gradient-gold)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                fontWeight: '700',
                fontSize: '1.2rem'
              }}>
                {movies.length}
              </span> 
              movie{movies.length !== 1 ? 's' : ''} found
            </motion.p>
            <div className="movie-grid">
              {movies.map((movie, index) => (
                <MovieCard key={movie.id} movie={movie} index={index} showFavoriteButton />
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

export default Home;
