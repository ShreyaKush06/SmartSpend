import React, { useState, useEffect } from 'react';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';

export default function App() {
  const [token, setToken] = useState(null);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(() => {
    // Check local storage or default to system preference (or light by default)
    const saved = localStorage.getItem('smartspend_theme');
    if (saved) return saved === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    const storedToken = localStorage.getItem('smartspend_token');
    const storedEmail = localStorage.getItem('smartspend_email');
    if (storedToken && storedEmail) {
      setToken(storedToken);
      setEmail(storedEmail);
    }
    setLoading(false);
  }, []);

  // Sync dark class on document root
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('smartspend_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('smartspend_theme', 'light');
    }
  }, [darkMode]);

  const handleAuthSuccess = (newToken, userEmail) => {
    setToken(newToken);
    setEmail(userEmail);
  };

  const handleLogout = () => {
    localStorage.removeItem('smartspend_token');
    localStorage.removeItem('smartspend_email');
    setToken(null);
    setEmail('');
  };

  const toggleTheme = () => {
    setDarkMode((prev) => !prev);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen mesh-gradient text-slate-900 dark:text-slate-100">
        <span className="w-12 h-12 border-4 border-primary-500/20 border-t-primary-600 rounded-full animate-spin mb-4" />
        <h2 className="text-xl font-medium text-slate-500 dark:text-slate-300">Initializing...</h2>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100 selection:bg-primary-100 dark:selection:bg-primary-900/30 selection:text-primary-900 dark:selection:text-primary-100">
      {token ? (
        <Dashboard 
          token={token} 
          email={email} 
          onLogout={handleLogout} 
          darkMode={darkMode} 
          toggleTheme={toggleTheme} 
        />
      ) : (
        <Auth 
          onAuthSuccess={handleAuthSuccess} 
          darkMode={darkMode} 
          toggleTheme={toggleTheme} 
        />
      )}
    </div>
  );
}
