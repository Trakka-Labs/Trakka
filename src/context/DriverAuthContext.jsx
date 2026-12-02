import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getDriverMe, logoutDriver } from '../lib/api';

const DriverAuthContext = createContext(null);

export function DriverAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkSession = useCallback(async () => {
    try {
      const result = await getDriverMe();
      setUser(result.rider);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const logout = useCallback(async () => {
    try {
      await logoutDriver();
    } catch {
      console.error('Logout failed', err);
    } finally {
      setUser(null);
    }
  }, []);

  const value = { user, loading, logout, checkSession };

  return (
    <DriverAuthContext.Provider value={value}>
      {children}
    </DriverAuthContext.Provider>
  );
}

export function useDriverAuth() {
  const context = useContext(DriverAuthContext);
  if (!context) {
    throw new Error('useDriverAuth must be used within DriverAuthProvider');
  }
  return context;
}
