import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([
    {
      id: 'n1',
      title: 'Welcome to EduCareer AI',
      message: 'Explore academic analytics, resume AI, career matching, and mock interviews.',
      unread: true,
    },
  ]);

  useEffect(() => {
    const token = localStorage.getItem('educareer_token');
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => {
        localStorage.removeItem('educareer_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login({ email, password, demoRole }) {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, demoRole }),
    });
    localStorage.setItem('educareer_token', res.token);
    setUser(res.user);
    return res.user;
  }

  async function register(payload) {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) {
      localStorage.setItem('educareer_token', res.token);
      setUser(res.user);
    }
    return res;
  }

  function logout() {
    localStorage.removeItem('educareer_token');
    setUser(null);
  }

  function addNotification(title, message) {
    setNotifications((prev) => [
      { id: String(Date.now()), title, message, unread: true },
      ...prev.slice(0, 9),
    ]);
  }

  function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        notifications,
        addNotification,
        markAllRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
