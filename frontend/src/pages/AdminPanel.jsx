import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../App';

function AdminPanel() {
  const { user, isAdmin } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [activeTab, setActiveTab] = useState('movies');
  const [movies, setMovies] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showOmdbModal, setShowOmdbModal] = useState(false);
  const [editingMovie, setEditingMovie] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Platform management state
  const [platforms, setPlatforms] = useState([]);
  const [showPlatformModal, setShowPlatformModal] = useState(false);
  const [editingPlatform, setEditingPlatform] = useState(null);
  const [platformForm, setPlatformForm] = useState({ name: '', icon: '', iconUrl: '', color: '#ffd700', url: '', iconType: 'emoji' });

  // OMDB Search state
  const [omdbQuery, setOmdbQuery] = useState('');
  const [omdbYear, setOmdbYear] = useState('');
  const [omdbResults, setOmdbResults] = useState([]);
  const [omdbLoading, setOmdbLoading] = useState(false);
  const [omdbError, setOmdbError] = useState('');
  const [selectedOmdbMovie, setSelectedOmdbMovie] = useState(null);
  const [omdbMovieDetails, setOmdbMovieDetails] = useState(null);
  const [importStreaming, setImportStreaming] = useState([{ platform: '', url: '' }]);
  const [selectedForBatchImport, setSelectedForBatchImport] = useState([]);
  const [batchImporting, setBatchImporting] = useState(false);

  // Form state for add/edit
  const emptyMovie = {
    title: '',
    year: new Date().getFullYear(),
    genre: '',
    language: 'Hindi',
    director: '',
    cast: '',
    rating: 0,
    duration: '',
    description: '',
    poster: '',
    releaseDate: '',
    trailerUrl: '',
    streamingLinks: [{ platform: '', url: '' }]
  };
  
  const [formData, setFormData] = useState(emptyMovie);

  useEffect(() => {
    if (!user || !isAdmin) {
      navigate('/login');
      return;
    }
    fetchData();
    fetchPlatforms();
  }, [user, isAdmin, navigate]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [moviesRes, statsRes] = await Promise.all([
        axios.get('/api/movies'),
        axios.get('/api/stats')
      ]);
      setMovies(moviesRes.data);
      setStats(statsRes.data);
    } catch (err) {
      setError('Failed to fetch data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPlatforms = async () => {
    try {
      const response = await axios.get('/api/admin/platforms');
      setPlatforms(response.data);
    } catch (err) {
      console.error('Failed to fetch platforms:', err);
    }
  };

  // Platform management functions
  const handlePlatformSubmit = async (e) => {
    e.preventDefault();
    try {
      // Prepare data based on iconType - only send relevant icon field
      const submitData = {
        name: platformForm.name,
        color: platformForm.color,
        url: platformForm.url,
        icon: platformForm.iconType === 'emoji' ? (platformForm.icon || '▶️') : '',
        iconUrl: platformForm.iconType === 'url' ? platformForm.iconUrl : ''
      };
      
      if (editingPlatform) {
        await axios.put(`/api/admin/platforms/${editingPlatform.id}`, submitData);
        setSuccess('Platform updated successfully!');
      } else {
        await axios.post('/api/admin/platforms', submitData);
        setSuccess('Platform added successfully!');
      }
      setShowPlatformModal(false);
      setPlatformForm({ name: '', icon: '', iconUrl: '', color: '#ffd700', url: '', iconType: 'emoji' });
      setEditingPlatform(null);
      fetchPlatforms();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save platform');
    }
  };

  const handleEditPlatform = (platform) => {
    setEditingPlatform(platform);
    const iconType = platform.iconUrl ? 'url' : 'emoji';
    setPlatformForm({ 
      name: platform.name, 
      icon: platform.icon || '', 
      iconUrl: platform.iconUrl || '', 
      color: platform.color || '#ffd700', 
      url: platform.url,
      iconType
    });
    setShowPlatformModal(true);
  };

  const handleTogglePlatform = async (platform) => {
    try {
      await axios.put(`/api/admin/platforms/${platform.id}`, { active: !platform.active });
      fetchPlatforms();
    } catch (err) {
      setError('Failed to update platform');
    }
  };

  const handleDeletePlatform = async (id) => {
    if (!window.confirm('Delete this platform?')) return;
    try {
      await axios.delete(`/api/admin/platforms/${id}`);
      setSuccess('Platform deleted');
      fetchPlatforms();
    } catch (err) {
      setError('Failed to delete platform');
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleStreamingLinkChange = (index, field, value) => {
    const updatedLinks = [...formData.streamingLinks];
    updatedLinks[index][field] = value;
    setFormData(prev => ({ ...prev, streamingLinks: updatedLinks }));
  };

  const addStreamingLink = () => {
    setFormData(prev => ({
      ...prev,
      streamingLinks: [...prev.streamingLinks, { platform: '', url: '' }]
    }));
  };

  const removeStreamingLink = (index) => {
    setFormData(prev => ({
      ...prev,
      streamingLinks: prev.streamingLinks.filter((_, i) => i !== index)
    }));
  };

  const openAddModal = () => {
    setFormData(emptyMovie);
    setShowAddModal(true);
    setError('');
  };

  const openEditModal = (movie) => {
    setEditingMovie(movie);
    setFormData({
      title: movie.title,
      year: movie.year,
      genre: Array.isArray(movie.genre) ? movie.genre.join(', ') : movie.genre,
      language: movie.language,
      director: movie.director,
      cast: Array.isArray(movie.cast) ? movie.cast.join(', ') : movie.cast,
      rating: movie.rating,
      duration: movie.duration || '',
      description: movie.description || '',
      poster: movie.poster || '',
      releaseDate: movie.releaseDate ? movie.releaseDate.split('T')[0] : '',
      streamingLinks: movie.streamingLinks?.length > 0 
        ? movie.streamingLinks 
        : [{ platform: '', url: '' }]
    });
    setShowEditModal(true);
    setError('');
  };

  const closeModals = () => {
    setShowAddModal(false);
    setShowEditModal(false);
    setShowOmdbModal(false);
    setEditingMovie(null);
    setFormData(emptyMovie);
    setError('');
    // Reset OMDB state
    setOmdbQuery('');
    setOmdbYear('');
    setOmdbResults([]);
    setOmdbError('');
    setSelectedOmdbMovie(null);
    setOmdbMovieDetails(null);
    setImportStreaming([{ platform: '', url: '' }]);
    setSelectedForBatchImport([]);
    setBatchImporting(false);
  };

  // OMDB Search Functions
  const handleOmdbSearch = async (e) => {
    e.preventDefault();
    if (!omdbQuery.trim()) return;
    
    setOmdbLoading(true);
    setOmdbError('');
    setOmdbResults([]);
    setSelectedOmdbMovie(null);
    setOmdbMovieDetails(null);
    
    try {
      let url = `/api/omdb/search?query=${encodeURIComponent(omdbQuery)}`;
      if (omdbYear) url += `&year=${omdbYear}`;
      
      const response = await axios.get(url);
      // Backend returns array directly
      if (Array.isArray(response.data) && response.data.length > 0) {
        setOmdbResults(response.data);
      } else {
        setOmdbError('No movies found');
      }
    } catch (err) {
      setOmdbError(err.response?.data?.message || 'Failed to search OMDB');
    } finally {
      setOmdbLoading(false);
    }
  };

  const handleSelectOmdbMovie = async (movie) => {
    setSelectedOmdbMovie(movie);
    setOmdbLoading(true);
    
    try {
      const response = await axios.get(`/api/omdb/movie/${movie.imdbID}`);
      setOmdbMovieDetails(response.data);
    } catch (err) {
      setOmdbError(err.response?.data?.message || 'Failed to fetch movie details');
    } finally {
      setOmdbLoading(false);
    }
  };

  const handleImportStreamingChange = (index, field, value) => {
    const updated = [...importStreaming];
    updated[index][field] = value;
    setImportStreaming(updated);
  };

  const addImportStreamingLink = () => {
    setImportStreaming([...importStreaming, { platform: '', url: '' }]);
  };

  const removeImportStreamingLink = (index) => {
    setImportStreaming(importStreaming.filter((_, i) => i !== index));
  };

  const handleImportMovie = async () => {
    if (!selectedOmdbMovie) return;
    
    setOmdbLoading(true);
    setOmdbError('');
    
    try {
      const streamingLinks = importStreaming.filter(l => l.platform && l.url);
      const response = await axios.post('/api/omdb/import', {
        imdbId: selectedOmdbMovie.imdbID,
        streamingLinks
      });
      
      setSuccess(`Movie "${response.data.movie.title}" imported successfully!`);
      closeModals();
      fetchData();
    } catch (err) {
      setOmdbError(err.response?.data?.message || 'Failed to import movie');
    } finally {
      setOmdbLoading(false);
    }
  };

  // Batch import functions
  const toggleBatchSelect = (movie) => {
    setSelectedForBatchImport(prev => {
      const exists = prev.find(m => m.imdbID === movie.imdbID);
      if (exists) {
        return prev.filter(m => m.imdbID !== movie.imdbID);
      }
      return [...prev, movie];
    });
  };

  const handleBatchImport = async () => {
    if (selectedForBatchImport.length === 0) return;
    
    setBatchImporting(true);
    setOmdbError('');
    let successCount = 0;
    let failedMovies = [];

    for (const movie of selectedForBatchImport) {
      try {
        await axios.post('/api/omdb/import', { imdbId: movie.imdbID });
        successCount++;
      } catch (err) {
        failedMovies.push(movie.Title);
      }
    }

    setBatchImporting(false);
    
    if (failedMovies.length > 0) {
      setOmdbError(`Failed to import: ${failedMovies.join(', ')}`);
    }
    
    if (successCount > 0) {
      setSuccess(`Successfully imported ${successCount} movie${successCount > 1 ? 's' : ''}!`);
      setSelectedForBatchImport([]);
      fetchData();
    }
  };

  const getPosterUrl = (url) => {
    if (!url || url === 'N/A') {
      return 'https://via.placeholder.com/300x450/1a1a2e/666?text=No+Poster';
    }
    return url;
  };

  const handleAddMovie = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const movieData = {
        ...formData,
        genre: formData.genre.split(',').map(g => g.trim()).filter(g => g),
        cast: formData.cast.split(',').map(c => c.trim()).filter(c => c),
        rating: parseFloat(formData.rating) || 0,
        year: parseInt(formData.year),
        streamingLinks: formData.streamingLinks.filter(l => l.platform && l.url)
      };

      await axios.post('/api/movies', movieData);
      setSuccess('Movie added successfully!');
      closeModals();
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add movie');
    }
  };

  const handleEditMovie = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const movieData = {
        ...formData,
        genre: formData.genre.split(',').map(g => g.trim()).filter(g => g),
        cast: formData.cast.split(',').map(c => c.trim()).filter(c => c),
        rating: parseFloat(formData.rating) || 0,
        year: parseInt(formData.year),
        streamingLinks: formData.streamingLinks.filter(l => l.platform && l.url)
      };

      await axios.put(`/api/movies/${editingMovie.id}`, movieData);
      setSuccess('Movie updated successfully!');
      closeModals();
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update movie');
    }
  };

  const handleDeleteMovie = async (id) => {
    if (!window.confirm('Are you sure you want to delete this movie?')) return;

    try {
      await axios.delete(`/api/movies/${id}`);
      setSuccess('Movie deleted successfully!');
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete movie');
    }
  };

  // Movie form render function (not a component to avoid re-render issues)
  const renderMovieForm = (onSubmit, submitText) => (
    <form onSubmit={onSubmit}>
      <div className="form-row">
        <div className="form-group">
          <label>Title *</label>
          <input
            type="text"
            name="title"
            value={formData.title}
            onChange={handleInputChange}
            placeholder="Movie title"
            required
          />
        </div>
        <div className="form-group">
          <label>Year *</label>
          <input
            type="number"
            name="year"
            value={formData.year}
            onChange={handleInputChange}
            placeholder="2024"
            required
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Language</label>
          <select name="language" value={formData.language} onChange={handleInputChange}>
            <option value="Hindi">Hindi</option>
            <option value="Telugu">Telugu</option>
            <option value="Tamil">Tamil</option>
            <option value="Kannada">Kannada</option>
            <option value="Malayalam">Malayalam</option>
            <option value="Bengali">Bengali</option>
            <option value="Marathi">Marathi</option>
            <option value="Punjabi">Punjabi</option>
          </select>
        </div>
        <div className="form-group">
          <label>Rating (0-10)</label>
          <input
            type="number"
            name="rating"
            value={formData.rating}
            onChange={handleInputChange}
            placeholder="8.5"
            step="0.1"
            min="0"
            max="10"
          />
        </div>
      </div>

      <div className="form-group">
        <label>Genre * (comma separated)</label>
        <input
          type="text"
          name="genre"
          value={formData.genre}
          onChange={handleInputChange}
          placeholder="Action, Drama, Thriller"
          required
        />
      </div>

      <div className="form-group">
        <label>Director *</label>
        <input
          type="text"
          name="director"
          value={formData.director}
          onChange={handleInputChange}
          placeholder="Director name"
          required
        />
      </div>

      <div className="form-group">
        <label>Cast (comma separated)</label>
        <input
          type="text"
          name="cast"
          value={formData.cast}
          onChange={handleInputChange}
          placeholder="Actor 1, Actor 2, Actor 3"
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Duration</label>
          <input
            type="text"
            name="duration"
            value={formData.duration}
            onChange={handleInputChange}
            placeholder="150 min"
          />
        </div>
        <div className="form-group">
          <label>Release Date</label>
          <input
            type="date"
            name="releaseDate"
            value={formData.releaseDate}
            onChange={handleInputChange}
          />
        </div>
      </div>

      <div className="form-group">
        <label>Poster URL</label>
        <input
          type="url"
          name="poster"
          value={formData.poster}
          onChange={handleInputChange}
          placeholder="https://example.com/poster.jpg"
        />
      </div>

      <div className="form-group">
        <label>Description</label>
        <textarea
          name="description"
          value={formData.description}
          onChange={handleInputChange}
          placeholder="Movie plot and description..."
          rows="3"
        />
      </div>

      <div className="form-group">
        <label>YouTube Trailer URL</label>
        <input
          type="url"
          name="trailerUrl"
          value={formData.trailerUrl || ''}
          onChange={handleInputChange}
          placeholder="https://www.youtube.com/watch?v=..."
        />
      </div>

      <div className="form-group">
        <label>Streaming Links</label>
        <div className="streaming-inputs">
          {formData.streamingLinks.map((link, index) => (
            <div key={index} className="streaming-input-row">
              <select
                value={link.platform}
                onChange={(e) => handleStreamingLinkChange(index, 'platform', e.target.value)}
              >
                <option value="">Select Platform</option>
                {platforms.filter(p => p.active).map(p => (
                  <option key={p.id} value={p.name}>{p.icon} {p.name}</option>
                ))}
              </select>
              <input
                type="url"
                placeholder="URL"
                value={link.url}
                onChange={(e) => handleStreamingLinkChange(index, 'url', e.target.value)}
              />
              {formData.streamingLinks.length > 1 && (
                <button type="button" onClick={() => removeStreamingLink(index)}>×</button>
              )}
            </div>
          ))}
          <button type="button" className="add-streaming-btn" onClick={addStreamingLink}>
            + Add Another Platform
          </button>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }}>
        {submitText}
      </button>
    </form>
  );

  if (!isAdmin) {
    return (
      <div className="container">
        <div className="empty-state">
          <h3>Access Denied</h3>
          <p>You need admin privileges to access this page.</p>
          <button className="btn btn-primary" onClick={() => navigate('/')}>
            Go Home
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container">
        <div className="loading">
          <div className="loading-spinner"></div>
          <p>Loading admin panel...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="admin-panel">
        <div className="admin-header">
          <h1>Admin Panel</h1>
        </div>

        {error && !showAddModal && !showEditModal && !showPlatformModal && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        {/* Tabs */}
        <div className="admin-tabs">
          <button 
            className={`tab-btn ${activeTab === 'movies' ? 'active' : ''}`}
            onClick={() => setActiveTab('movies')}
          >
            Movies
          </button>
          <button 
            className={`tab-btn ${activeTab === 'platforms' ? 'active' : ''}`}
            onClick={() => setActiveTab('platforms')}
          >
            Platforms
          </button>
          <button 
            className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            Users
          </button>
        </div>

        {/* Stats */}
        {stats && (
          <div className="admin-stats">
            <div className="stat-card">
              <h3>{stats.totalMovies}</h3>
              <p>Total Movies</p>
            </div>
            <div className="stat-card">
              <h3>{stats.totalUsers}</h3>
              <p>Total Users</p>
            </div>
            <div className="stat-card">
              <h3>{stats.genres}</h3>
              <p>Genres</p>
            </div>
            <div className="stat-card">
              <h3>{platforms.length}</h3>
              <p>Platforms</p>
            </div>
            <div className="stat-card">
              <h3>⭐ {stats.avgRating}</h3>
              <p>Avg Rating</p>
            </div>
          </div>
        )}

        {/* Movies Tab */}
        {activeTab === 'movies' && (
          <>
            <div className="tab-header">
              <h2>Manage Movies</h2>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-secondary" onClick={() => setShowOmdbModal(true)}>
                  Search OMDB
                </button>
                <button className="btn btn-primary" onClick={openAddModal}>
                  + Add Manually
                </button>
              </div>
            </div>
            <div className="table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Year</th>
                    <th>Language</th>
                    <th>IMDB Rating</th>
                    <th>Director</th>
                    <th>Actions</th>
                  </tr>
                </thead>
            <tbody>
              {movies.map(movie => (
                <tr key={movie.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <img 
                        src={movie.poster} 
                        alt={movie.title}
                        style={{ width: '40px', height: '60px', objectFit: 'cover', borderRadius: '4px' }}
                        onError={(e) => { e.target.src = 'https://via.placeholder.com/40x60?text=No'; }}
                      />
                      {movie.title}
                      {movie.imdbId && <span style={{ fontSize: '0.7rem', color: '#666' }}>IMDB</span>}
                    </div>
                  </td>
                  <td>{movie.year}</td>
                  <td>{movie.language}</td>
                  <td>⭐ {Number(movie.imdbRating || movie.rating || 0).toFixed(1)}</td>
                  <td>{movie.director}</td>
                  <td>
                    <div className="table-actions">
                      <button 
                        className="btn btn-secondary"
                        onClick={() => navigate(`/movie/${movie.id}`)}
                      >
                        View
                      </button>
                      <button 
                        className="btn btn-primary"
                        onClick={() => openEditModal(movie)}
                      >
                        Edit
                      </button>
                      <button 
                        className="btn btn-danger"
                        onClick={() => handleDeleteMovie(movie.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
              </table>
            </div>
          </>
        )}

        {/* Platforms Tab */}
        {activeTab === 'platforms' && (
          <>
            <div className="tab-header">
              <h2>Manage Streaming Platforms</h2>
              <button 
                className="btn btn-primary" 
                onClick={() => {
                  setPlatformForm({ name: '', icon: '', iconUrl: '', color: '#ffd700', url: '', iconType: 'emoji' });
                  setEditingPlatform(null);
                  setShowPlatformModal(true);
                }}
              >
                + Add Platform
              </button>
            </div>
            <div className="platforms-grid">
              {platforms.map(platform => (
                <div key={platform.id} className={`platform-card ${!platform.active ? 'inactive' : ''}`}>
                  <div className="platform-icon" style={platform.color ? { background: platform.color } : {}}>
                    {platform.iconUrl ? (
                      <img 
                        src={platform.iconUrl} 
                        alt={platform.name}
                        onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                      />
                    ) : null}
                    <span style={platform.iconUrl ? { display: 'none' } : { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>{platform.icon || '▶️'}</span>
                  </div>
                  <div className="platform-info">
                    <h4>{platform.name}</h4>
                    {platform.url && <p className="platform-url">{platform.url}</p>}
                    <span className={`status-badge ${platform.active ? 'active' : 'inactive'}`}>
                      {platform.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="platform-actions">
                    <button 
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleTogglePlatform(platform)}
                    >
                      {platform.active ? 'Disable' : 'Enable'}
                    </button>
                    <button 
                      className="btn btn-primary btn-sm"
                      onClick={() => handleEditPlatform(platform)}
                    >
                      Edit
                    </button>
                    <button 
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDeletePlatform(platform.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <>
            <div className="tab-header">
              <h2>Registered Users</h2>
            </div>
            <UsersTab />
          </>
        )}

        {/* Add Movie Modal */}
        {showAddModal && (
          <div className="modal-overlay" onClick={closeModals}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Add New Movie</h2>
                <button className="modal-close" onClick={closeModals}>×</button>
              </div>
              <div className="modal-body">
                {renderMovieForm(handleAddMovie, "Add Movie")}
              </div>
            </div>
          </div>
        )}

        {/* Edit Movie Modal */}
        {showEditModal && editingMovie && (
          <div className="modal-overlay" onClick={closeModals}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Edit Movie: {editingMovie.title}</h2>
                <button className="modal-close" onClick={closeModals}>×</button>
              </div>
              <div className="modal-body">
                {renderMovieForm(handleEditMovie, "Save Changes")}
              </div>
            </div>
          </div>
        )}

        {/* OMDB Search Modal */}
        {showOmdbModal && (
          <div className="modal-overlay" onClick={closeModals}>
            <div className="modal-content omdb-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Search OMDB Database</h2>
                <button className="modal-close" onClick={closeModals}>×</button>
              </div>
              
              {/* Search Form */}
              <form onSubmit={handleOmdbSearch} className="omdb-search-form">
                <div className="form-row">
                  <div className="form-group" style={{ flex: 2 }}>
                    <input
                      type="text"
                      placeholder="Search for a movie..."
                      value={omdbQuery}
                      onChange={(e) => setOmdbQuery(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <input
                      type="number"
                      placeholder="Year (optional)"
                      value={omdbYear}
                      onChange={(e) => setOmdbYear(e.target.value)}
                      min="1900"
                      max={new Date().getFullYear() + 1}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={omdbLoading}>
                    {omdbLoading ? 'Searching...' : 'Search'}
                  </button>
                </div>
              </form>

              {omdbError && <div className="error-message">{omdbError}</div>}

              {/* Search Results */}
              {omdbResults.length > 0 && !selectedOmdbMovie && (
                <div className="omdb-results">
                  <h3>Search Results <span style={{color: 'var(--text-tertiary)', fontSize: '0.9rem'}}>({omdbResults.length} found)</span></h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                    Click to select for import • Hold Ctrl/Cmd to multi-select
                  </p>
                  <div className="omdb-results-grid">
                    {omdbResults.map(movie => (
                      <div 
                        key={movie.imdbID} 
                        className={`omdb-result-card ${selectedForBatchImport.find(m => m.imdbID === movie.imdbID) ? 'selected' : ''}`}
                        onClick={(e) => {
                          if (e.ctrlKey || e.metaKey) {
                            toggleBatchSelect(movie);
                          } else {
                            handleSelectOmdbMovie(movie);
                          }
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          toggleBatchSelect(movie);
                        }}
                      >
                        <div className="poster-wrapper">
                          <img 
                            src={getPosterUrl(movie.Poster)}
                            alt={movie.Title}
                            onError={(e) => {
                              e.target.src = 'https://via.placeholder.com/300x450/1a1a2e/666?text=No+Poster';
                            }}
                          />
                        </div>
                        <div className="omdb-result-info">
                          <h4>{movie.Title}</h4>
                          <p>{movie.Year}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  {selectedForBatchImport.length > 0 && (
                    <div className="omdb-batch-actions">
                      <span>{selectedForBatchImport.length} selected</span>
                      <button 
                        className="btn btn-secondary" 
                        onClick={() => setSelectedForBatchImport([])}
                      >
                        Clear
                      </button>
                      <button 
                        className="btn btn-primary" 
                        onClick={handleBatchImport}
                        disabled={batchImporting}
                      >
                        {batchImporting ? 'Importing...' : `Import ${selectedForBatchImport.length} Movies`}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Movie Details for Import */}
              {selectedOmdbMovie && omdbMovieDetails && (
                <div className="omdb-import-section">
                  <button 
                    className="btn btn-secondary" 
                    onClick={() => { setSelectedOmdbMovie(null); setOmdbMovieDetails(null); }}
                    style={{ marginBottom: '1rem' }}
                  >
                    ← Back to Results
                  </button>
                  
                  <div className="omdb-movie-preview">
                    <img 
                      src={getPosterUrl(omdbMovieDetails.poster)} 
                      alt={omdbMovieDetails.title}
                      className="omdb-preview-poster"
                      onError={(e) => {
                        e.target.src = 'https://via.placeholder.com/300x450/1a1a2e/666?text=No+Poster';
                      }}
                    />
                    <div className="omdb-preview-details">
                      <h3>{omdbMovieDetails.title} ({omdbMovieDetails.year})</h3>
                      <p><strong>Director:</strong> {omdbMovieDetails.director}</p>
                      <p><strong>Cast:</strong> {omdbMovieDetails.cast?.join(', ')}</p>
                      <p><strong>Genre:</strong> {omdbMovieDetails.genre?.join(', ')}</p>
                      <p><strong>Language:</strong> {omdbMovieDetails.language}</p>
                      <p><strong>IMDB Rating:</strong> ⭐ {omdbMovieDetails.rating}</p>
                      <p><strong>Duration:</strong> {omdbMovieDetails.duration}</p>
                      {omdbMovieDetails.awards && <p><strong>Awards:</strong> {omdbMovieDetails.awards}</p>}
                      <p className="omdb-description">{omdbMovieDetails.description}</p>
                    </div>
                  </div>

                  {/* Streaming Links for Import */}
                  <div className="form-group" style={{ marginTop: '1rem' }}>
                    <label>Add Streaming Links (optional)</label>
                    <div className="streaming-inputs">
                      {importStreaming.map((link, index) => (
                        <div key={index} className="streaming-input-row">
                          <select
                            value={link.platform}
                            onChange={(e) => handleImportStreamingChange(index, 'platform', e.target.value)}
                            required
                          >
                            <option value="">Select Platform</option>
                            {platforms.filter(p => p.active).map(p => (
                              <option key={p.id} value={p.name}>{p.icon} {p.name}</option>
                            ))}
                          </select>
                          <input
                            type="url"
                            placeholder="URL"
                            value={link.url}
                            onChange={(e) => handleImportStreamingChange(index, 'url', e.target.value)}
                          />
                          {importStreaming.length > 1 && (
                            <button type="button" onClick={() => removeImportStreamingLink(index)}>×</button>
                          )}
                        </div>
                      ))}
                      <button type="button" className="add-streaming-btn" onClick={addImportStreamingLink}>
                        + Add Platform
                      </button>
                    </div>
                  </div>

                  <button 
                    className="btn btn-primary" 
                    onClick={handleImportMovie}
                    disabled={omdbLoading}
                    style={{ marginTop: '1rem', width: '100%' }}
                  >
                    {omdbLoading ? 'Importing...' : 'Import Movie to Collection'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Platform Modal */}
        {showPlatformModal && (
          <div className="modal-overlay" onClick={() => setShowPlatformModal(false)}>
            <div className="modal-content platform-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>{editingPlatform ? 'Edit Platform' : 'Add New Platform'}</h2>
                <button className="modal-close" onClick={() => setShowPlatformModal(false)}>×</button>
              </div>
              <div className="modal-body">
                <form onSubmit={handlePlatformSubmit}>
                  <div className="form-group">
                    <label>Platform Name *</label>
                    <input
                      type="text"
                      value={platformForm.name}
                      onChange={(e) => setPlatformForm({...platformForm, name: e.target.value})}
                      placeholder="e.g., Netflix, Disney+"
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>Icon Type</label>
                    <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                        <input
                          type="radio"
                          name="iconType"
                          value="emoji"
                          checked={platformForm.iconType === 'emoji'}
                          onChange={(e) => setPlatformForm({...platformForm, iconType: e.target.value, iconUrl: ''})}
                        />
                        Emoji / Text
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                        <input
                          type="radio"
                          name="iconType"
                          value="url"
                          checked={platformForm.iconType === 'url'}
                          onChange={(e) => setPlatformForm({...platformForm, iconType: e.target.value, icon: ''})}
                        />
                        Image URL
                      </label>
                    </div>
                  </div>

                  {platformForm.iconType === 'emoji' ? (
                    <div className="form-row">
                      <div className="form-group">
                        <label>Icon (emoji or letter)</label>
                        <input
                          type="text"
                          value={platformForm.icon}
                          onChange={(e) => setPlatformForm({...platformForm, icon: e.target.value})}
                          placeholder="e.g., 🎬 or N"
                        />
                      </div>
                      <div className="form-group">
                        <label>Brand Color</label>
                        <input
                          type="color"
                          value={platformForm.color || '#ffd700'}
                          onChange={(e) => setPlatformForm({...platformForm, color: e.target.value})}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="form-group">
                      <label>Icon Image URL</label>
                      <input
                        type="url"
                        value={platformForm.iconUrl || ''}
                        onChange={(e) => setPlatformForm({...platformForm, iconUrl: e.target.value})}
                        placeholder="https://example.com/logo.svg"
                      />
                      {platformForm.iconUrl && (
                        <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Preview:</span>
                          <img 
                            src={platformForm.iconUrl} 
                            alt="Preview" 
                            style={{ width: 40, height: 40, objectFit: 'contain', borderRadius: 4, background: 'var(--bg-tertiary)', padding: 4 }}
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        </div>
                      )}
                      <div className="form-group" style={{ marginTop: '1rem' }}>
                        <label>Background Color (optional)</label>
                        <input
                          type="color"
                          value={platformForm.color || '#ffd700'}
                          onChange={(e) => setPlatformForm({...platformForm, color: e.target.value})}
                        />
                      </div>
                    </div>
                  )}
                  
                  <div className="form-group">
                    <label>Base URL (optional)</label>
                    <input
                      type="url"
                      value={platformForm.url}
                      onChange={(e) => setPlatformForm({...platformForm, url: e.target.value})}
                      placeholder="e.g., https://netflix.com"
                    />
                  </div>
                  <div className="form-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => setShowPlatformModal(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary">
                      {editingPlatform ? 'Save Changes' : 'Add Platform'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Users Tab Component
function UsersTab() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [transferAdminTo, setTransferAdminTo] = useState('');

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/admin/users', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(response.data);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAdmin = async (userId, currentStatus) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`http://localhost:5000/api/admin/users/${userId}/role`, 
        { isAdmin: !currentStatus },
        { headers: { Authorization: `Bearer ${token}` }}
      );
      fetchUsers();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to update user role');
    }
  };

  const openDeleteModal = (user) => {
    setUserToDelete(user);
    setTransferAdminTo('');
    setShowDeleteModal(true);
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`http://localhost:5000/api/admin/users/${userToDelete.id}`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { transferAdminTo: userToDelete.isAdmin ? transferAdminTo : undefined }
      });
      setShowDeleteModal(false);
      setUserToDelete(null);
      fetchUsers();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to delete user');
    }
  };

  const nonAdminUsers = users.filter(u => !u.isAdmin && u.id !== userToDelete?.id);

  if (loading) return <div className="loading">Loading users...</div>;

  return (
    <>
      <div className="table-container">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Email</th>
              <th>Role</th>
              <th>Reviews</th>
              <th>Favorites</th>
              <th>Shelves</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user.id}>
                <td>{user.username}</td>
                <td>{user.email}</td>
                <td>
                  <span className={`role-badge ${user.isAdmin ? 'admin' : 'user'}`}>
                    {user.isAdmin ? 'Admin' : 'User'}
                  </span>
                </td>
                <td>{user.reviewCount || 0}</td>
                <td>{(user.favoriteActors?.length || 0) + (user.favoriteDirectors?.length || 0)}</td>
                <td>{user.shelves?.length || 0}</td>
                <td>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      className={`btn btn-sm ${user.isAdmin ? 'btn-secondary' : 'btn-primary'}`}
                      onClick={() => handleToggleAdmin(user.id, user.isAdmin)}
                    >
                      {user.isAdmin ? 'Remove Admin' : 'Make Admin'}
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => openDeleteModal(user)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Delete User Modal */}
      {showDeleteModal && userToDelete && (
        <div className="modal-overlay" onClick={() => setShowDeleteModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '450px' }}>
            <div className="modal-header">
              <h2>Delete User</h2>
              <button className="modal-close" onClick={() => setShowDeleteModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '1rem' }}>
                Are you sure you want to delete <strong>{userToDelete.username}</strong>?
                This action cannot be undone.
              </p>
              
              {userToDelete.isAdmin && (
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label style={{ color: 'var(--accent-gold)', marginBottom: '0.5rem', display: 'block' }}>
                    ⚠️ This user is an admin. Transfer admin rights to:
                  </label>
                  <select
                    value={transferAdminTo}
                    onChange={(e) => setTransferAdminTo(e.target.value)}
                    style={{ width: '100%' }}
                    required
                  >
                    <option value="">-- Select a user to transfer admin --</option>
                    {nonAdminUsers.map(u => (
                      <option key={u.id} value={u.id}>{u.username} ({u.email})</option>
                    ))}
                  </select>
                  {nonAdminUsers.length > 0 && (
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                      Please select a user to become the new admin.
                    </p>
                  )}
                  {nonAdminUsers.length === 0 && (
                    <p style={{ fontSize: '0.85rem', color: '#ef4444', marginTop: '0.5rem' }}>
                      ⚠️ No users available to transfer admin rights to.
                    </p>
                  )}
                </div>
              )}
              
              <div className="form-actions" style={{ marginTop: '1.5rem' }}>
                <button className="btn btn-secondary" onClick={() => setShowDeleteModal(false)}>
                  Cancel
                </button>
                <button 
                  className="btn btn-danger" 
                  onClick={handleDeleteUser}
                  disabled={userToDelete.isAdmin && nonAdminUsers.length > 0 && !transferAdminTo}
                >
                  Delete User
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default AdminPanel;
