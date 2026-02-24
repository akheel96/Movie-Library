import { useState, useContext, useEffect, useCallback } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { AuthContext } from '../App';
import ImageCropper from '../components/ImageCropper';

function Profile() {
  const { userId } = useParams();
  const { user: currentUser, logout, updateUserData } = useContext(AuthContext);
  const navigate = useNavigate();
  
  // Profile data
  const [profileUser, setProfileUser] = useState(null);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Follow system
  const [isFollowing, setIsFollowing] = useState(false);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [showFollowersModal, setShowFollowersModal] = useState(false);
  const [showFollowingModal, setShowFollowingModal] = useState(false);
  
  // Activity & Content
  const [activities, setActivities] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [shelves, setShelves] = useState([]);
  const [watchedMovies, setWatchedMovies] = useState([]);
  const [favoriteMovies, setFavoriteMovies] = useState([]);
  
  // Tabs
  const [activeTab, setActiveTab] = useState('activity');
  
  // User search for mentions
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [loadingSuggested, setLoadingSuggested] = useState(false);
  
  // Cover photo
  const [coverPhoto, setCoverPhoto] = useState(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  
  // Avatar upload with cropper
  const [showAvatarCropper, setShowAvatarCropper] = useState(false);
  const [avatarToCrop, setAvatarToCrop] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  
  // Avatar picker dialog
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [avatarTab, setAvatarTab] = useState('upload');
  const [avatarUrl, setAvatarUrl] = useState('');
  
  // Display name editing
  const [isEditingDisplayName, setIsEditingDisplayName] = useState(false);
  const [displayNameInput, setDisplayNameInput] = useState('');

  // Pre-defined avatar options
  const AVATAR_OPTIONS = [
    { id: 'avatar1', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix' },
    { id: 'avatar2', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka' },
    { id: 'avatar3', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Tigger' },
    { id: 'avatar4', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Cookie' },
    { id: 'avatar5', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Oscar' },
    { id: 'avatar6', url: 'https://api.dicebear.com/7.x/fun-emoji/svg?seed=Happy' },
    { id: 'avatar7', url: 'https://api.dicebear.com/7.x/fun-emoji/svg?seed=Cool' },
    { id: 'avatar8', url: 'https://api.dicebear.com/7.x/lorelei/svg?seed=Luna' },
    { id: 'avatar9', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Max' },
    { id: 'avatar10', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Sophie' },
    { id: 'avatar11', url: 'https://api.dicebear.com/7.x/micah/svg?seed=Sam' },
    { id: 'avatar12', url: 'https://api.dicebear.com/7.x/micah/svg?seed=Lily' }
  ];

  const targetUserId = userId || currentUser?.id;

  const fetchProfileData = useCallback(async () => {
    if (!targetUserId) return;
    
    setLoading(true);
    setError('');
    
    try {
      // Fetch user profile
      const profileRes = await axios.get(`/api/users/${targetUserId}`);
      setProfileUser(profileRes.data);
      setIsOwnProfile(currentUser?.id === targetUserId);
      setCoverPhoto(profileRes.data.coverPhoto || null);
      
      // Check if following
      if (currentUser && currentUser.id !== targetUserId) {
        const followingRes = await axios.get(`/api/users/${currentUser.id}/following`);
        setIsFollowing(followingRes.data.some(u => u.id === targetUserId));
      }
      
      // Fetch followers and following
      const [followersRes, followingRes] = await Promise.all([
        axios.get(`/api/users/${targetUserId}/followers`),
        axios.get(`/api/users/${targetUserId}/following`)
      ]);
      setFollowers(followersRes.data);
      setFollowing(followingRes.data);
      
      // Fetch user's reviews
      const moviesRes = await axios.get('/api/movies');
      const userReviews = [];
      moviesRes.data.forEach(movie => {
        (movie.reviews || []).forEach(review => {
          if (review.userId === targetUserId) {
            userReviews.push({
              ...review,
              movieId: movie.id,
              movieTitle: movie.title,
              moviePoster: movie.poster,
              movieYear: movie.year
            });
          }
        });
      });
      setReviews(userReviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
      
      // Fetch shelves
      setShelves(profileRes.data.publicShelves || []);
      
      // Fetch activities
      if (profileRes.data.recentActivity) {
        setActivities(profileRes.data.recentActivity);
      }
      
      // Fetch watched movies for grid display
      if (isOwnProfile || profileRes.data.watchedCount > 0) {
        try {
          const watchedRes = await axios.get('/api/watched');
          // watchedRes.data is already movies array
          setWatchedMovies(watchedRes.data.slice(0, 12));
        } catch (e) {
          // User might not have access
        }
      }
      
      // Fetch favorite movies
      try {
        const favRes = await axios.get('/api/favorites/movies');
        setFavoriteMovies(favRes.data.slice(0, 6));
      } catch (e) {
        // Ignore
      }
      
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [targetUserId, currentUser]);

  useEffect(() => {
    if (!currentUser && !userId) {
      navigate('/login');
      return;
    }
    fetchProfileData();
  }, [currentUser, userId, navigate, fetchProfileData]);

  const handleFollow = async () => {
    if (!currentUser) {
      navigate('/login');
      return;
    }
    
    try {
      if (isFollowing) {
        await axios.delete(`/api/users/${targetUserId}/follow`);
        setIsFollowing(false);
        setFollowers(prev => prev.filter(f => f.id !== currentUser.id));
      } else {
        await axios.post(`/api/users/${targetUserId}/follow`);
        setIsFollowing(true);
        setFollowers(prev => [...prev, { id: currentUser.id, username: currentUser.username, avatarUrl: currentUser.avatarUrl }]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleCoverPhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }
    
    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5MB');
      return;
    }
    
    setUploadingCover(true);
    
    try {
      // Convert to base64
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result;
        
        try {
          await axios.put('/api/user/settings', { coverPhoto: base64 });
          setCoverPhoto(base64);
        } catch (err) {
          setError(err.response?.data?.message || 'Failed to upload cover photo');
        } finally {
          setUploadingCover(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setError('Failed to process image');
      setUploadingCover(false);
    }
  };

  const handleAvatarSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }
    
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5MB');
      return;
    }
    
    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatarToCrop(reader.result);
      setShowAvatarCropper(true);
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarCropComplete = async (croppedImage) => {
    setShowAvatarCropper(false);
    setShowAvatarPicker(false);
    setUploadingAvatar(true);
    
    try {
      await axios.put('/api/user/settings', { avatarUrl: croppedImage });
      if (updateUserData) {
        updateUserData({ avatarUrl: croppedImage });
      }
      setProfileUser(prev => ({ ...prev, avatarUrl: croppedImage }));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload avatar');
    } finally {
      setUploadingAvatar(false);
      setAvatarToCrop(null);
    }
  };

  const handleAvatarUrlSubmit = async () => {
    if (!avatarUrl.trim()) return;
    setUploadingAvatar(true);
    setShowAvatarPicker(false);
    
    try {
      await axios.put('/api/user/settings', { avatarUrl: avatarUrl });
      if (updateUserData) {
        updateUserData({ avatarUrl: avatarUrl });
      }
      setProfileUser(prev => ({ ...prev, avatarUrl: avatarUrl }));
      setAvatarUrl('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to set avatar URL');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAvatarOptionSelect = async (url) => {
    setUploadingAvatar(true);
    setShowAvatarPicker(false);
    
    try {
      await axios.put('/api/user/settings', { avatarUrl: url });
      if (updateUserData) {
        updateUserData({ avatarUrl: url });
      }
      setProfileUser(prev => ({ ...prev, avatarUrl: url }));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to set avatar');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveDisplayName = async () => {
    if (!displayNameInput.trim()) {
      setIsEditingDisplayName(false);
      return;
    }
    
    try {
      await axios.put('/api/user/settings', { displayName: displayNameInput.trim() });
      if (updateUserData) {
        updateUserData({ displayName: displayNameInput.trim() });
      }
      setProfileUser(prev => ({ ...prev, displayName: displayNameInput.trim() }));
      setIsEditingDisplayName(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update display name');
    }
  };

  const searchUsers = async (query) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await axios.get(`/api/users/search?q=${encodeURIComponent(query)}`);
      setSearchResults(res.data.filter(u => u.id !== currentUser?.id));
    } catch (e) {
      setSearchResults([]);
    }
  };

  const fetchSuggestedUsers = async () => {
    setLoadingSuggested(true);
    try {
      const res = await axios.get('/api/users/suggested');
      setSuggestedUsers(res.data);
    } catch (e) {
      setSuggestedUsers([]);
    } finally {
      setLoadingSuggested(false);
    }
  };

  const formatTimeAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  };

  const getActivityIcon = (type) => {
    const icons = {
      'follow': '👥',
      'review': '✍️',
      'rating': '⭐',
      'watchlist_add': '📋',
      'watched': '✅',
      'favorite': '❤️',
      'shelf_add': '📚',
      'share': '📤'
    };
    return icons[type] || '🎬';
  };

  const getActivityText = (activity) => {
    switch (activity.type) {
      case 'follow':
        return `started following ${activity.targetUsername || 'a user'}`;
      case 'review':
        return `reviewed "${activity.data?.movieTitle || 'a movie'}"`;
      case 'rating':
        return `rated "${activity.data?.movieTitle || 'a movie'}" ${activity.data?.rating}⭐`;
      case 'watchlist_add':
        return `added "${activity.data?.movieTitle || 'a movie'}" to watchlist`;
      case 'watched':
        return `watched "${activity.data?.movieTitle || 'a movie'}"`;
      case 'favorite':
        return `favorited "${activity.data?.movieTitle || 'a movie'}"`;
      case 'shelf_add':
        return `added a movie to "${activity.data?.shelfName || 'a shelf'}"`;
      default:
        return 'did something';
    }
  };

  if (loading) {
    return (
      <div className="profile-page">
        <div className="container">
          <div className="profile-loading">
            <div className="loading-spinner"></div>
            <p>Loading profile...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="profile-page">
        <div className="container">
          <div className="profile-error">
            <span className="error-icon">😢</span>
            <h2>Oops!</h2>
            <p>{error}</p>
            <button className="btn btn-primary" onClick={() => navigate('/')}>Go Home</button>
          </div>
        </div>
      </div>
    );
  }

  if (!profileUser) return null;

  return (
    <div className="profile-page">
      <div className="container">
        {/* Instagram-style Profile Header */}
        <motion.div 
          className="profile-header-ig"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Cover Photo / Gradient */}
          <div className="profile-cover">
            {coverPhoto ? (
              <img src={coverPhoto} alt="Cover" />
            ) : null}
            <div className="cover-gradient"></div>
            {isOwnProfile && (
              <label className="cover-edit-btn">
                {uploadingCover ? '⏳ Uploading...' : '📷 Edit Cover'}
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleCoverPhotoChange}
                  disabled={uploadingCover}
                />
              </label>
            )}
          </div>
          
          <div className="profile-main">
            {/* Avatar Section */}
            <div className="profile-avatar-section">
              <div className="profile-avatar-lg">
                {profileUser.avatarUrl || currentUser?.avatarUrl ? (
                  <img 
                    src={isOwnProfile ? currentUser?.avatarUrl : profileUser.avatarUrl} 
                    alt={profileUser.username}
                  />
                ) : (
                  <span className="avatar-letter">
                    {profileUser.username?.charAt(0).toUpperCase()}
                  </span>
                )}
                {isOwnProfile && (
                  <button 
                    className="avatar-edit-btn" 
                    title="Change avatar"
                    onClick={() => setShowAvatarPicker(true)}
                    disabled={uploadingAvatar}
                  >
                    {uploadingAvatar ? '⏳' : '📷'}
                  </button>
                )}
              </div>
            </div>
            
            {/* Profile Info */}
            <div className="profile-info-section">
              <div className="profile-name-row">
                {isEditingDisplayName ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="text"
                      value={displayNameInput}
                      onChange={(e) => setDisplayNameInput(e.target.value)}
                      placeholder="Display Name"
                      autoFocus
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '1.2rem',
                        fontWeight: '600'
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveDisplayName();
                        if (e.key === 'Escape') setIsEditingDisplayName(false);
                      }}
                    />
                    <button 
                      className="btn btn-primary btn-sm"
                      onClick={handleSaveDisplayName}
                    >
                      ✓
                    </button>
                    <button 
                      className="btn btn-outline btn-sm"
                      onClick={() => setIsEditingDisplayName(false)}
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <>
                    <h1 className="profile-username">
                      {profileUser.displayName || profileUser.username}
                    </h1>
                    {isOwnProfile && (
                      <button 
                        className="edit-name-btn"
                        title="Edit display name"
                        onClick={() => {
                          setDisplayNameInput(profileUser.displayName || profileUser.username);
                          setIsEditingDisplayName(true);
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '0.9rem',
                          opacity: 0.6,
                          marginLeft: '8px'
                        }}
                      >
                        ✏️
                      </button>
                    )}
                  </>
                )}
                {profileUser.role === 'admin' && (
                  <span className="verified-badge" title="Admin">👑</span>
                )}
              </div>
              
              {isOwnProfile && profileUser.displayName && (
                <p className="profile-username-sub" style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  @{profileUser.username}
                </p>
              )}
              
              {isOwnProfile && (
                <p className="profile-email">{currentUser?.email}</p>
              )}
              
              {/* Stats Row - Instagram Style */}
              <div className="profile-stats-ig">
                <div className="stat-item">
                  <span className="stat-number">{profileUser.watchedCount || 0}</span>
                  <span className="stat-label">Movies</span>
                </div>
                <button 
                  className="stat-item clickable"
                  onClick={() => setShowFollowersModal(true)}
                >
                  <span className="stat-number">{followers.length}</span>
                  <span className="stat-label">Followers</span>
                </button>
                <button 
                  className="stat-item clickable"
                  onClick={() => setShowFollowingModal(true)}
                >
                  <span className="stat-number">{following.length}</span>
                  <span className="stat-label">Following</span>
                </button>
              </div>
              
              {/* Bio / Favorites */}
              <div className="profile-bio">
                {profileUser.favoriteActors?.length > 0 && (
                  <p>🎭 Loves: {profileUser.favoriteActors.slice(0, 3).join(', ')}</p>
                )}
                {profileUser.favoriteDirectors?.length > 0 && (
                  <p>🎬 Directors: {profileUser.favoriteDirectors.slice(0, 3).join(', ')}</p>
                )}
                <p className="join-date">📅 Joined {new Date(profileUser.createdAt || Date.now()).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>
              </div>
              
              {/* Action Buttons */}
              <div className="profile-actions">
                {isOwnProfile ? (
                  <>
                    <button 
                      className="btn btn-outline"
                      onClick={() => navigate('/settings')}
                    >
                      ⚙️ Edit Profile
                    </button>
                    <button 
                      className="btn btn-outline"
                      onClick={() => {
                        setShowUserSearch(true);
                        fetchSuggestedUsers();
                      }}
                    >
                      🔍 Find Friends
                    </button>
                    {currentUser?.role === 'admin' && (
                      <button 
                        className="btn btn-primary"
                        onClick={() => navigate('/admin')}
                      >
                        👑 Admin Panel
                      </button>
                    )}
                    <button 
                      className="btn btn-danger"
                      onClick={handleLogout}
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <button 
                      className={`btn ${isFollowing ? 'btn-outline' : 'btn-primary'} follow-btn`}
                      onClick={handleFollow}
                    >
                      {isFollowing ? '✓ Following' : '+ Follow'}
                    </button>
                    <button 
                      className="btn btn-outline"
                      onClick={() => navigate(`/share?user=${targetUserId}`)}
                    >
                      💬 Message
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Highlights / Favorites Section */}
        {favoriteMovies.length > 0 && (
          <motion.div 
            className="profile-highlights"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            <h3>❤️ Favorites</h3>
            <div className="highlights-scroll">
              {favoriteMovies.map(movie => (
                <Link 
                  key={movie.id} 
                  to={`/movie/${movie.id}`}
                  className="highlight-item"
                >
                  <div className="highlight-ring">
                    <img src={movie.poster} alt={movie.title} />
                  </div>
                  <span className="highlight-name">{movie.title.slice(0, 10)}...</span>
                </Link>
              ))}
            </div>
          </motion.div>
        )}

        {/* Tab Navigation */}
        <div className="profile-tabs">
          <button 
            className={`profile-tab ${activeTab === 'activity' ? 'active' : ''}`}
            onClick={() => setActiveTab('activity')}
          >
            <span className="tab-icon">📊</span>
            <span className="tab-text">Activity</span>
          </button>
          <button 
            className={`profile-tab ${activeTab === 'reviews' ? 'active' : ''}`}
            onClick={() => setActiveTab('reviews')}
          >
            <span className="tab-icon">✍️</span>
            <span className="tab-text">Reviews</span>
            {reviews.length > 0 && <span className="tab-badge">{reviews.length}</span>}
          </button>
          <button 
            className={`profile-tab ${activeTab === 'movies' ? 'active' : ''}`}
            onClick={() => setActiveTab('movies')}
          >
            <span className="tab-icon">🎬</span>
            <span className="tab-text">Movies</span>
          </button>
          <button 
            className={`profile-tab ${activeTab === 'shelves' ? 'active' : ''}`}
            onClick={() => setActiveTab('shelves')}
          >
            <span className="tab-icon">📚</span>
            <span className="tab-text">Collections</span>
          </button>
        </div>

        {/* Tab Content */}
        <AnimatePresence mode="wait">
          <motion.div 
            key={activeTab}
            className="profile-content"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {/* Activity Feed */}
            {activeTab === 'activity' && (
              <div className="activity-feed">
                <h3 className="section-title">Recent Activity</h3>
                {activities.length > 0 ? (
                  <div className="activity-list">
                    {activities.map((activity, index) => (
                      <motion.div 
                        key={activity.id || index}
                        className="activity-item"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <div className="activity-icon">{getActivityIcon(activity.type)}</div>
                        <div className="activity-content">
                          <p className="activity-text">
                            <strong>{profileUser.username}</strong> {getActivityText(activity)}
                          </p>
                          <span className="activity-time">{formatTimeAgo(activity.createdAt || activity.timestamp)}</span>
                        </div>
                        {activity.data?.moviePoster && (
                          <img 
                            src={activity.data.moviePoster} 
                            alt="" 
                            className="activity-poster"
                          />
                        )}
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon">📭</span>
                    <p>No recent activity</p>
                    {isOwnProfile && (
                      <Link to="/" className="btn btn-primary">Explore Movies</Link>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Reviews */}
            {activeTab === 'reviews' && (
              <div className="reviews-grid">
                <h3 className="section-title">Reviews ({reviews.length})</h3>
                {reviews.length > 0 ? (
                  <div className="reviews-list">
                    {reviews.map((review, index) => (
                      <motion.div 
                        key={review.id || index}
                        className="review-card"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <Link to={`/movie/${review.movieId}`} className="review-movie">
                          <img src={review.moviePoster} alt={review.movieTitle} />
                          <div className="review-movie-info">
                            <h4>{review.movieTitle}</h4>
                            <span>{review.movieYear}</span>
                          </div>
                        </Link>
                        <div className="review-content">
                          <div className="review-rating">
                            {'⭐'.repeat(Math.round(review.rating || 0))}
                            <span>{review.rating}/10</span>
                          </div>
                          <p className="review-text">{review.content || review.review || review.text || review.comment}</p>
                          <span className="review-date">{formatTimeAgo(review.createdAt)}</span>
                        </div>
                        <div className="review-engagement">
                          <span>👍 {review.likes || 0}</span>
                          <span>💬 {review.replies?.length || 0}</span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon">✍️</span>
                    <p>No reviews yet</p>
                    {isOwnProfile && (
                      <Link to="/" className="btn btn-primary">Write Your First Review</Link>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Movies Grid */}
            {activeTab === 'movies' && (
              <div className="movies-section">
                <h3 className="section-title">Watched Movies ({profileUser.watchedCount || 0})</h3>
                {watchedMovies.length > 0 ? (
                  <div className="profile-movies-grid">
                    {watchedMovies.map((movie, index) => (
                      <motion.div 
                        key={movie.id}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: index * 0.03 }}
                      >
                        <Link to={`/movie/${movie.id}`} className="profile-movie-card">
                          <img src={movie.poster} alt={movie.title} />
                          <div className="movie-overlay">
                            <span className="movie-rating">⭐ {movie.rating ? Number(movie.rating).toFixed(1) : 'N/A'}</span>
                          </div>
                        </Link>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon">🎬</span>
                    <p>No watched movies</p>
                    {isOwnProfile && (
                      <Link to="/" className="btn btn-primary">Start Watching</Link>
                    )}
                  </div>
                )}
                
                {isOwnProfile && (
                  <div className="movies-actions">
                    <Link to="/watchlist" className="btn btn-outline">
                      📋 View Watchlist ({currentUser?.watchlist?.length || 0})
                    </Link>
                    <Link to="/watched" className="btn btn-outline">
                      ✅ View All Watched
                    </Link>
                  </div>
                )}
              </div>
            )}

            {/* Collections/Shelves */}
            {activeTab === 'shelves' && (
              <div className="shelves-section">
                <h3 className="section-title">Collections</h3>
                {shelves.length > 0 ? (
                  <div className="shelves-grid">
                    {shelves.map((shelf, index) => (
                      <motion.div 
                        key={shelf.id}
                        className="shelf-card"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <div className="shelf-cover">
                          {shelf.coverImage ? (
                            <img src={shelf.coverImage} alt={shelf.name} />
                          ) : (
                            <div className="shelf-placeholder">📚</div>
                          )}
                        </div>
                        <div className="shelf-info">
                          <h4>{shelf.name}</h4>
                          <p>{shelf.movieCount} movies</p>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon">📚</span>
                    <p>No public collections</p>
                    {isOwnProfile && (
                      <Link to="/settings" className="btn btn-primary">Create Collection</Link>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Followers Modal */}
        <AnimatePresence>
          {showFollowersModal && (
            <motion.div 
              className="modal-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowFollowersModal(false)}
            >
              <motion.div 
                className="modal-content followers-modal"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={e => e.stopPropagation()}
              >
                <div className="modal-header">
                  <h2>Followers</h2>
                  <button className="modal-close" onClick={() => setShowFollowersModal(false)}>×</button>
                </div>
                <div className="modal-body">
                  {followers.length > 0 ? (
                    <div className="users-list">
                      {followers.map(follower => (
                        <Link 
                          key={follower.id}
                          to={`/profile/${follower.id}`}
                          className="user-list-item"
                          onClick={() => setShowFollowersModal(false)}
                        >
                          <div className="user-avatar-sm">
                            {follower.avatarUrl ? (
                              <img src={follower.avatarUrl} alt={follower.username} />
                            ) : (
                              <span>{follower.username?.charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <span className="user-name">{follower.username}</span>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <p>No followers yet</p>
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Following Modal */}
        <AnimatePresence>
          {showFollowingModal && (
            <motion.div 
              className="modal-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowFollowingModal(false)}
            >
              <motion.div 
                className="modal-content followers-modal"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={e => e.stopPropagation()}
              >
                <div className="modal-header">
                  <h2>Following</h2>
                  <button className="modal-close" onClick={() => setShowFollowingModal(false)}>×</button>
                </div>
                <div className="modal-body">
                  {following.length > 0 ? (
                    <div className="users-list">
                      {following.map(user => (
                        <Link 
                          key={user.id}
                          to={`/profile/${user.id}`}
                          className="user-list-item"
                          onClick={() => setShowFollowingModal(false)}
                        >
                          <div className="user-avatar-sm">
                            {user.avatarUrl ? (
                              <img src={user.avatarUrl} alt={user.username} />
                            ) : (
                              <span>{user.username?.charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <span className="user-name">{user.username}</span>
                          {isOwnProfile && (
                            <button 
                              className="btn btn-sm btn-outline"
                              onClick={async (e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                await axios.delete(`/api/users/${user.id}/follow`);
                                setFollowing(prev => prev.filter(u => u.id !== user.id));
                              }}
                            >
                              Unfollow
                            </button>
                          )}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <p>Not following anyone</p>
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* User Search Modal */}
        <AnimatePresence>
          {showUserSearch && (
            <motion.div 
              className="modal-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowUserSearch(false)}
            >
              <motion.div 
                className="modal-content user-search-modal"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={e => e.stopPropagation()}
              >
                <div className="modal-header">
                  <h2>🔍 Find Friends</h2>
                  <button className="modal-close" onClick={() => setShowUserSearch(false)}>×</button>
                </div>
                <div className="modal-body">
                  <div className="search-input-group">
                    <input
                      type="text"
                      placeholder="Search by username..."
                      value={userSearchQuery}
                      onChange={(e) => {
                        setUserSearchQuery(e.target.value);
                        searchUsers(e.target.value);
                      }}
                      autoFocus
                    />
                  </div>
                  
                  {searchResults.length > 0 && (
                    <div className="users-list">
                      {searchResults.map(user => (
                        <div key={user.id} className="user-list-item">
                          <Link 
                            to={`/profile/${user.id}`}
                            className="user-info-link"
                            onClick={() => setShowUserSearch(false)}
                          >
                            <div className="user-avatar-sm">
                              {user.avatarUrl ? (
                                <img src={user.avatarUrl} alt={user.username} />
                              ) : (
                                <span>{user.username?.charAt(0).toUpperCase()}</span>
                              )}
                            </div>
                            <div className="user-name-info">
                              <span className="user-name">{user.displayName || user.username}</span>
                              {user.displayName && <span className="user-username">@{user.username}</span>}
                            </div>
                          </Link>
                          <button 
                            className="btn btn-sm btn-primary"
                            onClick={async () => {
                              try {
                                await axios.post(`/api/users/${user.id}/follow`);
                                setFollowing(prev => [...prev, user]);
                                setSuggestedUsers(prev => prev.filter(u => u.id !== user.id));
                              } catch (e) {
                                // May already be following
                              }
                            }}
                          >
                            Follow
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {userSearchQuery && searchResults.length === 0 && (
                    <div className="empty-state">
                      <p>No users found</p>
                    </div>
                  )}
                  
                  {/* Suggested Users when no search query */}
                  {!userSearchQuery && (
                    <div className="suggested-users-section">
                      <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                        Suggested Users
                      </h3>
                      {loadingSuggested ? (
                        <div className="loading-state" style={{ textAlign: 'center', padding: '20px' }}>
                          ⏳ Loading...
                        </div>
                      ) : suggestedUsers.length > 0 ? (
                        <div className="users-list">
                          {suggestedUsers.map(user => (
                            <div key={user.id} className="user-list-item">
                              <Link 
                                to={`/profile/${user.id}`}
                                className="user-info-link"
                                onClick={() => setShowUserSearch(false)}
                              >
                                <div className="user-avatar-sm">
                                  {user.avatarUrl ? (
                                    <img src={user.avatarUrl} alt={user.username} />
                                  ) : (
                                    <span>{user.username?.charAt(0).toUpperCase()}</span>
                                  )}
                                </div>
                                <div className="user-name-info">
                                  <span className="user-name">{user.displayName || user.username}</span>
                                  {user.displayName && <span className="user-username">@{user.username}</span>}
                                  <span className="user-stats">
                                    🎬 {user.watchedCount || 0} movies • 👥 {user.followersCount || 0} followers
                                  </span>
                                </div>
                              </Link>
                              <button 
                                className="btn btn-sm btn-primary"
                                onClick={async () => {
                                  try {
                                    await axios.post(`/api/users/${user.id}/follow`);
                                    setFollowing(prev => [...prev, user]);
                                    setSuggestedUsers(prev => prev.filter(u => u.id !== user.id));
                                  } catch (e) {
                                    // May already be following
                                  }
                                }}
                              >
                                Follow
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="empty-state" style={{ textAlign: 'center', padding: '20px', color: 'var(--text-secondary)' }}>
                          <p>No suggested users available</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Avatar Picker Dialog */}
        <AnimatePresence>
          {showAvatarPicker && (
            <motion.div 
              className="modal-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAvatarPicker(false)}
            >
              <motion.div 
                className="modal-content avatar-picker-modal"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="modal-header">
                  <h2>Change Profile Picture</h2>
                  <button className="modal-close" onClick={() => setShowAvatarPicker(false)}>×</button>
                </div>
                
                <div className="avatar-picker-tabs">
                  <button 
                    className={`picker-tab ${avatarTab === 'upload' ? 'active' : ''}`}
                    onClick={() => setAvatarTab('upload')}
                  >
                    📤 Upload
                  </button>
                  <button 
                    className={`picker-tab ${avatarTab === 'url' ? 'active' : ''}`}
                    onClick={() => setAvatarTab('url')}
                  >
                    🔗 URL
                  </button>
                  <button 
                    className={`picker-tab ${avatarTab === 'avatars' ? 'active' : ''}`}
                    onClick={() => setAvatarTab('avatars')}
                  >
                    👤 Avatars
                  </button>
                </div>
                
                <div className="modal-body avatar-picker-content">
                  {avatarTab === 'upload' && (
                    <div className="upload-section">
                      <div className="upload-preview">
                        {currentUser?.avatarUrl ? (
                          <img src={currentUser.avatarUrl} alt="Current avatar" />
                        ) : (
                          <span className="preview-letter">{currentUser?.username?.charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <p className="upload-hint">Upload an image to crop and set as your profile picture</p>
                      <label className="btn btn-primary upload-btn">
                        📷 Choose Image
                        <input 
                          type="file" 
                          accept="image/*" 
                          onChange={(e) => {
                            handleAvatarSelect(e);
                            if (e.target.files?.[0]) {
                              setShowAvatarPicker(false);
                            }
                          }}
                          style={{ display: 'none' }}
                        />
                      </label>
                    </div>
                  )}
                  
                  {avatarTab === 'url' && (
                    <div className="url-section">
                      <div className="url-preview">
                        {avatarUrl ? (
                          <img 
                            src={avatarUrl} 
                            alt="Preview" 
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        ) : (
                          <span className="preview-placeholder">🖼️</span>
                        )}
                      </div>
                      <div className="url-input-group">
                        <input
                          type="url"
                          placeholder="Enter image URL..."
                          value={avatarUrl}
                          onChange={(e) => setAvatarUrl(e.target.value)}
                        />
                        <button 
                          className="btn btn-primary"
                          onClick={handleAvatarUrlSubmit}
                          disabled={!avatarUrl.trim()}
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  )}
                  
                  {avatarTab === 'avatars' && (
                    <div className="avatars-grid">
                      {AVATAR_OPTIONS.map(avatar => (
                        <button
                          key={avatar.id}
                          className="avatar-option"
                          onClick={() => handleAvatarOptionSelect(avatar.url)}
                        >
                          <img src={avatar.url} alt={avatar.id} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Avatar Cropper Modal */}
        <AnimatePresence>
          {showAvatarCropper && avatarToCrop && (
            <ImageCropper
              image={avatarToCrop}
              onCropComplete={handleAvatarCropComplete}
              onCancel={() => {
                setShowAvatarCropper(false);
                setAvatarToCrop(null);
              }}
              circular={true}
              aspectRatio={1}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default Profile;
