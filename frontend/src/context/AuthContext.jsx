import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  // Set authorization header whenever token changes
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      localStorage.setItem('token', token);
    } else {
      delete axios.defaults.headers.common['Authorization'];
      localStorage.removeItem('token');
    }
  }, [token]);

  // Load user profile on mount
  useEffect(() => {
    const fetchUser = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await axios.get('/api/auth/me');
        setUser(res.data);
      } catch (err) {
        console.error('Session restore failed:', err);
        setUser(null);
        setToken(null);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [token]);

  // Login handler
  const login = async (email, password) => {
    try {
      const res = await axios.post('/api/auth/login', { email, password });
      setToken(res.data.token);
      // Fetch detailed profile immediately
      const meRes = await axios.get('/api/auth/me', {
        headers: { Authorization: `Bearer ${res.data.token}` }
      });
      setUser(meRes.data);
      return { success: true };
    } catch (err) {
      console.error('Login error:', err);
      const errMsg = err.response?.data?.error || 'Login failed';
      throw new Error(errMsg);
    }
  };

  // Register handler
  const register = async (email, password, role) => {
    try {
      const res = await axios.post('/api/auth/register', { email, password, role });
      setToken(res.data.token);
      const meRes = await axios.get('/api/auth/me', {
        headers: { Authorization: `Bearer ${res.data.token}` }
      });
      setUser(meRes.data);
      return { success: true };
    } catch (err) {
      console.error('Register error:', err);
      const errMsg = err.response?.data?.error || 'Registration failed';
      throw new Error(errMsg);
    }
  };

  // Logout handler
  const logout = () => {
    setUser(null);
    setToken(null);
  };

  // Helper to update current profile in context after edits
  const refreshUser = async () => {
    try {
      const res = await axios.get('/api/auth/me');
      setUser(res.data);
    } catch (err) {
      console.error('Failed refreshing profile:', err);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};
