import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../App';

// Profile picture options (avatar service)
const AVATAR_OPTIONS = [
  { id: 'default', url: null, label: 'Initial' },
  { id: 'avatar1', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix', label: 'Avatar 1' },
  { id: 'avatar2', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka', label: 'Avatar 2' },
  { id: 'avatar3', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Tigger', label: 'Avatar 3' },
  { id: 'avatar4', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Cookie', label: 'Robot 1' },
  { id: 'avatar5', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Oscar', label: 'Robot 2' },
  { id: 'avatar6', url: 'https://api.dicebear.com/7.x/fun-emoji/svg?seed=Happy', label: 'Emoji 1' },
  { id: 'avatar7', url: 'https://api.dicebear.com/7.x/fun-emoji/svg?seed=Cool', label: 'Emoji 2' },
  { id: 'avatar8', url: 'https://api.dicebear.com/7.x/lorelei/svg?seed=Luna', label: 'Artistic 1' }
];

// Theme options
const THEME_OPTIONS = [
  { id: 'dark-gold', label: 'Dark Gold (Default)', primary: '#ffd700', bg: '#0a0a0f' },
  { id: 'dark-purple', label: 'Dark Purple', primary: '#a855f7', bg: '#0f0a15' },
  { id: 'dark-blue', label: 'Dark Blue', primary: '#3b82f6', bg: '#0a0f15' },
  { id: 'dark-green', label: 'Dark Emerald', primary: '#10b981', bg: '#0a0f0d' },
  { id: 'dark-red', label: 'Dark Crimson', primary: '#ef4444', bg: '#0f0a0a' },
  { id: 'dark-pink', label: 'Dark Rose', primary: '#ec4899', bg: '#0f0a0d' }
];

// Language options
const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi (हिंदी)' },
  { code: 'ta', label: 'Tamil (தமிழ்)' },
  { code: 'te', label: 'Telugu (తెలుగు)' },
  { code: 'ml', label: 'Malayalam (മലയാളം)' },
  { code: 'kn', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'bn', label: 'Bengali (বাংলা)' },
  { code: 'mr', label: 'Marathi (मराठी)' }
];

function Settings() {
  const { user, logout, updateUserData } = useContext(AuthContext);
  const navigate = useNavigate();

  // Settings state
  const [activeTab, setActiveTab] = useState('theme');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Profile settings
  const [selectedAvatar, setSelectedAvatar] = useState(user?.avatar || 'default');
  const [customAvatarUrl, setCustomAvatarUrl] = useState('');

  // Security settings
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  // Privacy settings
  const [privacySettings, setPrivacySettings] = useState({
    watchHistoryPublic: user?.settings?.watchHistoryPublic ?? true,
    showInSearch: user?.settings?.showInSearch ?? true,
    allowFollowers: user?.settings?.allowFollowers ?? true
  });

  // Parental controls
  const [parentalSettings, setParentalSettings] = useState({
    kidFriendlyMode: user?.settings?.kidFriendlyMode ?? false,
    hideAdultContent: user?.settings?.hideAdultContent ?? false,
    maxRating: user?.settings?.maxRating ?? 'UA'
  });

  // Preferences
  const [preferences, setPreferences] = useState({
    theme: user?.settings?.theme || 'dark-gold',
    defaultLanguage: user?.settings?.defaultLanguage || 'en',
    subtitleLanguage: user?.settings?.subtitleLanguage || 'en'
  });

  useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 4000);
  };

  const handleAvatarChange = async (avatarId) => {
    const avatar = AVATAR_OPTIONS.find(a => a.id === avatarId);
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.put('/api/user/settings', {
        avatar: avatarId,
        avatarUrl: avatar?.url || null
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSelectedAvatar(avatarId);
      updateUserData({ avatar: avatarId, avatarUrl: avatar?.url });
      showMessage('success', 'Profile picture updated!');
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Failed to update avatar');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showMessage('error', 'New passwords do not match');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      showMessage('error', 'Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.put('/api/user/password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showMessage('success', 'Password changed successfully!');
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  const handlePrivacyUpdate = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.put('/api/user/settings', {
        settings: { ...user?.settings, ...privacySettings }
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      updateUserData({ settings: { ...user?.settings, ...privacySettings } });
      showMessage('success', 'Privacy settings updated!');
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Failed to update settings');
    } finally {
      setLoading(false);
    }
  };

  const handleParentalUpdate = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.put('/api/user/settings', {
        settings: { ...user?.settings, ...parentalSettings }
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      updateUserData({ settings: { ...user?.settings, ...parentalSettings } });
      showMessage('success', 'Parental controls updated!');
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Failed to update settings');
    } finally {
      setLoading(false);
    }
  };

  const handleThemeChange = async (themeId) => {
    const theme = THEME_OPTIONS.find(t => t.id === themeId);
    
    // Apply theme immediately to CSS
    document.documentElement.style.setProperty('--accent-primary', theme.primary);
    document.documentElement.style.setProperty('--bg-primary', theme.bg);
    
    setPreferences(prev => ({ ...prev, theme: themeId }));
    
    try {
      const token = localStorage.getItem('token');
      await axios.put('/api/user/settings', {
        settings: { ...user?.settings, theme: themeId }
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      updateUserData({ settings: { ...user?.settings, theme: themeId } });
      localStorage.setItem('theme', themeId);
      showMessage('success', 'Theme updated!');
    } catch (err) {
      console.error('Failed to save theme:', err);
    }
  };

  const handlePreferencesUpdate = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.put('/api/user/settings', {
        settings: { ...user?.settings, ...preferences }
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      updateUserData({ settings: { ...user?.settings, ...preferences } });
      localStorage.setItem('theme', preferences.theme);
      showMessage('success', 'Preferences updated!');
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Failed to update preferences');
    } finally {
      setLoading(false);
    }
  };

  const handleExportData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/user/export', {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const dataStr = JSON.stringify(response.data, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `movielib-data-${user.username}-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      showMessage('success', 'Data exported successfully!');
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Failed to export data');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmText = prompt('Type "DELETE" to confirm account deletion. This action cannot be undone.');
    if (confirmText !== 'DELETE') {
      showMessage('error', 'Account deletion cancelled');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.delete('/api/user/account', {
        headers: { Authorization: `Bearer ${token}` }
      });
      logout();
      navigate('/');
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Failed to delete account');
      setLoading(false);
    }
  };

  if (!user) return null;

  const tabs = [
    { id: 'theme', label: '🎨 Themes', icon: '🎨' },
    { id: 'privacy', label: '🔒 Privacy', icon: '🔒' },
    { id: 'parental', label: '👨‍👩‍👧 Parental', icon: '👨‍👩‍👧' },
    { id: 'preferences', label: '⚙️ Preferences', icon: '⚙️' },
    { id: 'security', label: '🔑 Security', icon: '🔑' },
    { id: 'data', label: '📊 Data', icon: '📊' }
  ];

  return (
    <div className="container">
      <div className="settings-page">
        <h1 className="settings-title">⚙️ Settings</h1>

        {message.text && (
          <div className={`${message.type}-message`} style={{ marginBottom: '1rem' }}>
            {message.text}
          </div>
        )}

        <div className="settings-layout">
          {/* Tabs */}
          <div className="settings-tabs">
            {tabs.map(tab => (
              <button
                key={tab.id}
                className={`settings-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span className="tab-icon">{tab.icon}</span>
                <span className="tab-label">{tab.label.split(' ')[1]}</span>
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="settings-content">
            {/* Theme Tab */}
            {activeTab === 'theme' && (
              <div className="settings-section">
                <h2>UI Theme</h2>
                <p className="settings-description">Customize the look and feel of MovieLib</p>
                
                <div className="theme-grid">
                  {THEME_OPTIONS.map(theme => (
                    <button
                      key={theme.id}
                      className={`theme-option ${preferences.theme === theme.id ? 'selected' : ''}`}
                      onClick={() => handleThemeChange(theme.id)}
                      style={{ '--theme-primary': theme.primary, '--theme-bg': theme.bg }}
                    >
                      <div className="theme-preview">
                        <div className="theme-color" style={{ background: theme.primary }}></div>
                        <div className="theme-bg" style={{ background: theme.bg }}></div>
                      </div>
                      <span className="theme-label">{theme.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Privacy Tab */}
            {activeTab === 'privacy' && (
              <div className="settings-section">
                <h2>Privacy Settings</h2>
                <p className="settings-description">Control who can see your activity</p>
                
                <div className="settings-options">
                  <label className="setting-toggle">
                    <span>
                      <strong>Watch History Visibility</strong>
                      <small>Allow others to see your watch history</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={privacySettings.watchHistoryPublic}
                      onChange={(e) => setPrivacySettings(prev => ({
                        ...prev,
                        watchHistoryPublic: e.target.checked
                      }))}
                    />
                    <span className="toggle-slider"></span>
                  </label>

                  <label className="setting-toggle">
                    <span>
                      <strong>Show in User Search</strong>
                      <small>Allow others to find your profile</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={privacySettings.showInSearch}
                      onChange={(e) => setPrivacySettings(prev => ({
                        ...prev,
                        showInSearch: e.target.checked
                      }))}
                    />
                    <span className="toggle-slider"></span>
                  </label>

                  <label className="setting-toggle">
                    <span>
                      <strong>Allow Followers</strong>
                      <small>Let other users follow you</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={privacySettings.allowFollowers}
                      onChange={(e) => setPrivacySettings(prev => ({
                        ...prev,
                        allowFollowers: e.target.checked
                      }))}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>

                <button 
                  className="btn btn-primary" 
                  onClick={handlePrivacyUpdate}
                  disabled={loading}
                  style={{ marginTop: '1.5rem' }}
                >
                  {loading ? 'Saving...' : 'Save Privacy Settings'}
                </button>
              </div>
            )}

            {/* Parental Tab */}
            {activeTab === 'parental' && (
              <div className="settings-section">
                <h2>Parental Controls</h2>
                <p className="settings-description">Configure content filters for a family-friendly experience</p>
                
                <div className="settings-options">
                  <label className="setting-toggle">
                    <span>
                      <strong>Kid-Friendly Mode</strong>
                      <small>Only show content suitable for all ages</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={parentalSettings.kidFriendlyMode}
                      onChange={(e) => setParentalSettings(prev => ({
                        ...prev,
                        kidFriendlyMode: e.target.checked,
                        hideAdultContent: e.target.checked ? true : prev.hideAdultContent
                      }))}
                    />
                    <span className="toggle-slider"></span>
                  </label>

                  <label className="setting-toggle">
                    <span>
                      <strong>Hide Adult Content</strong>
                      <small>Filter out 18+ rated movies</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={parentalSettings.hideAdultContent}
                      onChange={(e) => setParentalSettings(prev => ({
                        ...prev,
                        hideAdultContent: e.target.checked
                      }))}
                    />
                    <span className="toggle-slider"></span>
                  </label>

                  <div className="setting-select">
                    <span>
                      <strong>Maximum Content Rating</strong>
                      <small>Restrict content above this rating</small>
                    </span>
                    <select
                      value={parentalSettings.maxRating}
                      onChange={(e) => setParentalSettings(prev => ({
                        ...prev,
                        maxRating: e.target.value
                      }))}
                    >
                      <option value="U">U (Universal)</option>
                      <option value="UA">U/A (Parental Guidance)</option>
                      <option value="A">A (Adults Only)</option>
                      <option value="all">All Ratings</option>
                    </select>
                  </div>
                </div>

                <button 
                  className="btn btn-primary" 
                  onClick={handleParentalUpdate}
                  disabled={loading}
                  style={{ marginTop: '1.5rem' }}
                >
                  {loading ? 'Saving...' : 'Save Parental Controls'}
                </button>
              </div>
            )}

            {/* Preferences Tab */}
            {activeTab === 'preferences' && (
              <div className="settings-section">
                <h2>Language & Preferences</h2>
                <p className="settings-description">Set your default language and subtitle preferences</p>
                
                <div className="settings-options">
                  <div className="setting-select">
                    <span>
                      <strong>Default Language</strong>
                      <small>Preferred movie language</small>
                    </span>
                    <select
                      value={preferences.defaultLanguage}
                      onChange={(e) => setPreferences(prev => ({
                        ...prev,
                        defaultLanguage: e.target.value
                      }))}
                    >
                      {LANGUAGE_OPTIONS.map(lang => (
                        <option key={lang.code} value={lang.code}>{lang.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="setting-select">
                    <span>
                      <strong>Subtitle Language</strong>
                      <small>Preferred subtitle language</small>
                    </span>
                    <select
                      value={preferences.subtitleLanguage}
                      onChange={(e) => setPreferences(prev => ({
                        ...prev,
                        subtitleLanguage: e.target.value
                      }))}
                    >
                      <option value="none">No Subtitles</option>
                      {LANGUAGE_OPTIONS.map(lang => (
                        <option key={lang.code} value={lang.code}>{lang.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <button 
                  className="btn btn-primary" 
                  onClick={handlePreferencesUpdate}
                  disabled={loading}
                  style={{ marginTop: '1.5rem' }}
                >
                  {loading ? 'Saving...' : 'Save Preferences'}
                </button>
              </div>
            )}

            {/* Security Tab */}
            {activeTab === 'security' && (
              <div className="settings-section">
                <h2>Change Password</h2>
                <p className="settings-description">Update your account password</p>
                
                <form onSubmit={handlePasswordChange} className="password-form">
                  <div className="form-group">
                    <label>Current Password</label>
                    <input
                      type="password"
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm(prev => ({
                        ...prev,
                        currentPassword: e.target.value
                      }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>New Password</label>
                    <input
                      type="password"
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm(prev => ({
                        ...prev,
                        newPassword: e.target.value
                      }))}
                      required
                      minLength="6"
                    />
                  </div>

                  <div className="form-group">
                    <label>Confirm New Password</label>
                    <input
                      type="password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm(prev => ({
                        ...prev,
                        confirmPassword: e.target.value
                      }))}
                      required
                    />
                  </div>

                  <button 
                    type="submit" 
                    className="btn btn-primary"
                    disabled={loading}
                  >
                    {loading ? 'Changing...' : 'Change Password'}
                  </button>
                </form>
              </div>
            )}

            {/* Data Tab */}
            {activeTab === 'data' && (
              <div className="settings-section">
                <h2>Your Data</h2>
                <p className="settings-description">Export or delete your account data</p>
                
                <div className="data-actions">
                  <div className="data-action-card">
                    <h3>📥 Export Data</h3>
                    <p>Download a JSON file containing all your data including watchlist, watched movies, reviews, and settings.</p>
                    <button 
                      className="btn btn-secondary"
                      onClick={handleExportData}
                      disabled={loading}
                    >
                      {loading ? 'Exporting...' : 'Download My Data'}
                    </button>
                  </div>

                  <div className="data-action-card danger">
                    <h3>🗑️ Delete Account</h3>
                    <p>Permanently delete your account and all associated data. This action cannot be undone.</p>
                    <button 
                      className="btn btn-danger"
                      onClick={handleDeleteAccount}
                      disabled={loading}
                    >
                      Delete My Account
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
