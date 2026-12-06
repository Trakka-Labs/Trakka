import { createContext, useCallback, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getDriverMe, logoutDriver } from '../lib/api';
import { queryKeys } from '../lib/queryClient';

const DriverAuthContext = createContext(null);

export function DriverAuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data, isPending, refetch } = useQuery({
    queryKey: queryKeys.driverMe,
    queryFn: getDriverMe,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const user = data?.rider ?? null;
  const loading = isPending;

  const checkSession = useCallback(async () => {
    const result = await refetch();
    return result.data?.rider ?? null;
  }, [refetch]);

  const logout = useCallback(async () => {
    try {
      await logoutDriver();
    } catch (err) {
      console.error('Logout failed', err);
    } finally {
      queryClient.removeQueries({ queryKey: queryKeys.driverMe })
      queryClient.removeQueries({ queryKey: queryKeys.driverRoutes })
      queryClient.removeQueries({ queryKey: ['driver', 'route'] })
    }
  }, [queryClient]);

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
