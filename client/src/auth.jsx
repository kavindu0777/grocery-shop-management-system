import { createContext, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getToken, setUnauthorizedHandler } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken())); // token saved? ask the server who we are
  const navigate = useNavigate();

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      navigate('/login', { replace: true });
    });
    if (getToken()) {
      api.auth.me().then(setUser).catch(() => setUser(null)).finally(() => setChecking(false));
    }
  }, [navigate]);

  const value = {
    user,
    checking,
    async login(username, password) {
      setUser(await api.auth.login(username, password));
    },
    logout() {
      api.auth.logout();
      setUser(null);
      navigate('/login', { replace: true });
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
