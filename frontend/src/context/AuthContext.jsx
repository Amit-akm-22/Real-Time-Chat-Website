import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/auth.service.js';
import {
  refreshAccessToken,
  registerAuthHandlers,
  setAccessToken as setApiAccessToken,
} from '../services/api.js';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const clearAuthState = useCallback(() => {
    setApiAccessToken(null);
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerAuthHandlers({
      onTokenRefreshed: (newToken, refreshedUser) => {
        setAccessToken(newToken);
        if (refreshedUser) {
          setUser(refreshedUser);
        }
      },
      onAuthFailure: () => {
        clearAuthState();
      },
    });
  }, [clearAuthState]);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const hasSession = await authService.hasActiveSession();
        if (!active) return;

        if (!hasSession) {
          clearAuthState();
          return;
        }

        const { accessToken: token, user: restoredUser } = await refreshAccessToken();
        if (!active) return;
        setAccessToken(token);
        if (restoredUser) {
          setUser(restoredUser);
        } else {
          const profile = await authService.getMe();
          if (active) setUser(profile);
        }
      } catch {
        if (active) clearAuthState();
      } finally {
        if (active) setIsInitializing(false);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, [clearAuthState]);

  const login = useCallback(async (credentials) => {
    const { user: loggedInUser, accessToken: token } = await authService.login(credentials);
    setAccessToken(token);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    const { user: newUser, accessToken: token } = await authService.register(payload);
    setAccessToken(token);
    setUser(newUser);
    return newUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  const logoutAll = useCallback(async () => {
    try {
      await authService.logoutAll();
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  const updateProfile = useCallback(async (payload) => {
    const updatedUser = await authService.updateProfile(payload);
    setUser(updatedUser);
    return updatedUser;
  }, []);

  const refreshUser = useCallback(async () => {
    const freshUser = await authService.getMe();
    setUser(freshUser);
    return freshUser;
  }, []);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      isAuthenticated: Boolean(user && accessToken),
      isInitializing,
      login,
      register,
      logout,
      logoutAll,
      updateProfile,
      refreshUser,
      clearAuthState,
    }),
    [
      user,
      accessToken,
      isInitializing,
      login,
      register,
      logout,
      logoutAll,
      updateProfile,
      refreshUser,
      clearAuthState,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
