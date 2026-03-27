import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import storageService from '../services/storageService';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [storageStats, setStorageStats] = useState(null);
  const [loading, setLoading] = useState(true);

  /**
   * Helper to set Authorization headers for all Axios requests
   */
  const setAxiosAuthHeader = (token) => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  };

  /**
   * Fetches user profile and storage quota.
   * Named 'fetchProfile' internally but exported as 'refreshStats' 
   * to match your MainView.jsx usage.
   */
  const fetchProfile = useCallback(async () => {
    const token = localStorage.getItem('token');
    
    if (!token) {
      setLoading(false);
      return;
    }

    setAxiosAuthHeader(token);

    try {
      // Fetch both profile and storage usage in parallel
      const [profileRes, stats] = await Promise.all([
        axios.get('/api/auth/me'), 
        storageService.getUserQuota().catch(err => {
          console.warn("Could not fetch storage stats:", err);
          return null; 
        })
      ]);

      setUser(profileRes.data);
      setStorageStats(stats);
    } catch (err) {
      console.error("Session verification failed:", err);
      // If unauthorized, wipe the session
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleLocalLogout();
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Initialize Auth on app mount
  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  /**
   * Internal helper to clear local state
   */
  const handleLocalLogout = () => {
    localStorage.removeItem('token');
    setAxiosAuthHeader(null);
    setUser(null);
    setStorageStats(null);
  };

  /**
   * Called by Login.jsx after receiving the JWT token
   */
  const login = async (token) => {
    localStorage.setItem('token', token);
    setAxiosAuthHeader(token);
    await fetchProfile();
  };

  /**
   * Handles user logout
   */
  const logout = useCallback(async () => {
    try {
      // Optional backend call to blacklist token or clear cookies
      await axios.post('/api/auth/logout');
    } catch (err) {
      console.warn("Backend logout notification failed", err);
    } finally {
      handleLocalLogout();
      window.location.href = '/login';
    }
  }, []);

  /**
   * Global Axios Interceptor
   * If any request returns a 401 (Unauthorized), automatically log the user out.
   */
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          handleLocalLogout();
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
    return () => axios.interceptors.response.eject(interceptor);
  }, []);

  return (
    <AuthContext.Provider value={{ 
      user, 
      storageStats, 
      loading, 
      isAuthenticated: !!user, 
      login, 
      logout,
      refreshStats: fetchProfile // This matches your MainView.jsx
    }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};