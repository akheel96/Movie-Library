import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect, createContext, Suspense, lazy } from 'react';
import axios from 'axios';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ParticleBackground from './components/ParticleBackground';

// Lazy load pages for better initial load performance
const Home = lazy(() => import('./pages/Home'));
const MovieDetail = lazy(() => import('./pages/MovieDetail'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const Profile = lazy(() => import('./pages/Profile'));
const Watchlist = lazy(() => import('./pages/Watchlist'));
const WatchedList = lazy(() => import('./pages/WatchedList'));
const Discovery = lazy(() => import('./pages/Discovery'));
const Settings = lazy(() => import('./pages/Settings'));

// Loading fallback component
const PageLoader = () => (
  <div style={{ 
    display: 'flex', 
    justifyContent: 'center', 
    alignItems: 'center', 
    minHeight: '50vh',
    color: 'var(--text-secondary)'
  }}>
    <div className="loading-spinner"></div>
  </div>
);

// Create Auth Context
export const AuthContext = createContext(null);

// API Base URL
const API_URL = '/api';

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  // Apply saved theme on mount
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
      const themes = {
        'dark-gold': { primary: '#ffd700', bg: '#0a0a0f' },
        'dark-purple': { primary: '#a855f7', bg: '#0f0a15' },
        'dark-blue': { primary: '#3b82f6', bg: '#0a0f15' },
        'dark-green': { primary: '#10b981', bg: '#0a0f0d' },
        'dark-red': { primary: '#ef4444', bg: '#0f0a0a' },
        'dark-pink': { primary: '#ec4899', bg: '#0f0a0d' }
      };
      const theme = themes[savedTheme];
      if (theme) {
        document.documentElement.style.setProperty('--accent-primary', theme.primary);
        document.documentElement.style.setProperty('--bg-primary', theme.bg);
      }
    }
  }, []);

  // Set axios default header
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      // Fetch user profile
      fetchProfile();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchProfile = async () => {
    try {
      const [profileRes, favoritesRes] = await Promise.all([
        axios.get(`${API_URL}/user`),
        axios.get(`${API_URL}/favorites/movies`)
      ]);
      
      setUser({
        ...profileRes.data,
        favoriteMovies: favoritesRes.data.map(m => m.id) || []
      });
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      logout();
    } finally {
      setLoading(false);
    }
  };

  const updateUserData = (newData) => {
    setUser(prev => ({ ...prev, ...newData }));
  };

  const login = async (email, password) => {
    const response = await axios.post(`${API_URL}/auth/login`, { email, password });
    const { token: newToken, user: userData } = response.data;
    localStorage.setItem('token', newToken);
    setToken(newToken);
    setUser(userData);
    axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
    return response.data;
  };

  const register = async (username, email, password) => {
    const response = await axios.post(`${API_URL}/auth/register`, { username, email, password });
    const { token: newToken, user: userData } = response.data;
    localStorage.setItem('token', newToken);
    setToken(newToken);
    setUser(userData);
    axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
    return response.data;
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    delete axios.defaults.headers.common['Authorization'];
  };

  // Watchlist functions
  const addToWatchlist = async (movieId) => {
    const response = await axios.post(`${API_URL}/watchlist/${movieId}`);
    setUser(prev => ({ ...prev, watchlist: response.data.watchlist }));
    return response.data;
  };

  const removeFromWatchlist = async (movieId) => {
    const response = await axios.delete(`${API_URL}/watchlist/${movieId}`);
    setUser(prev => ({ ...prev, watchlist: response.data.watchlist }));
    return response.data;
  };

  // Watched functions
  const markAsWatched = async (movieId) => {
    const response = await axios.post(`${API_URL}/watched/${movieId}`);
    setUser(prev => ({ ...prev, watched: response.data.watched }));
    return response.data;
  };

  const removeFromWatched = async (movieId) => {
    const response = await axios.delete(`${API_URL}/watched/${movieId}`);
    setUser(prev => ({ ...prev, watched: response.data.watched }));
    return response.data;
  };

  const isInWatchlist = (movieId) => {
    return user?.watchlist?.includes(movieId) || false;
  };

  const isWatched = (movieId) => {
    return user?.watched?.includes(movieId) || false;
  };

  // Favorites functions
  const addToFavorites = async (movieId) => {
    await axios.post(`${API_URL}/favorites/movies/${movieId}`);
    // Update user state to include the new favorite
    setUser(prev => ({
      ...prev,
      favoriteMovies: [...(prev.favoriteMovies || []), movieId]
    }));
    return;
  };

  const removeFromFavorites = async (movieId) => {
    await axios.delete(`${API_URL}/favorites/movies/${movieId}`);
    // Update user state to remove the favorite
    setUser(prev => ({
      ...prev,
      favoriteMovies: (prev.favoriteMovies || []).filter(id => id !== movieId)
    }));
    return;
  };

  const isFavorite = (movieId) => {
    return user?.favoriteMovies?.includes(movieId) || false;
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="loading-spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ 
      user, 
      token, 
      login, 
      register, 
      logout, 
      isAdmin: user?.role === 'admin',
      addToWatchlist,
      removeFromWatchlist,
      markAsWatched,
      removeFromWatched,
      isInWatchlist,
      isWatched,
      addToFavorites,
      removeFromFavorites,
      isFavorite,
      updateUserData
    }}>
      <Router>
        <div className="app">
          <ParticleBackground />
          <Navbar />
          <main>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/movie/:id" element={<MovieDetail />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/profile/:userId" element={<Profile />} />
                <Route path="/admin" element={<AdminPanel />} />
                <Route path="/watchlist" element={<Watchlist />} />
                <Route path="/watched" element={<WatchedList />} />
                <Route path="/discover" element={<Discovery />} />
                <Route path="/settings" element={<Settings />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
        </div>
      </Router>
    </AuthContext.Provider>
  );
}

export default App;
