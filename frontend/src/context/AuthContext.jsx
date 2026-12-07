import { createContext, useContext, useEffect, useState } from 'react';
import { authService, hasRole as authHasRole, can as authCan } from '../services/authService';
import { sessionCoordinator } from '../services/sessionCoordinator';
import apiClient from '../services/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [idleWarning, setIdleWarning] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadUser() {
      try {
        const authUser = await authService.validateSession();
        if (mounted && authUser) {
          setUser(authUser);
        } else if (mounted) {
          setUser(null);
        }
      } catch (err) {
        if (mounted) {
          setError(err.message);
          setUser(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadUser();

    const unsubscribe = sessionCoordinator.subscribeSessionEvents((event) => {
      if (!mounted) return;
      if (event.type === 'LOGOUT' || event.type === 'ROLE_REVOKED') {
        setUser(null);
        setIdleWarning(false);
      } else if (event.type === 'ACCOUNT_SWITCH' && event.user) {
        setUser(event.user);
      } else if (event.type === 'IDLE_WARNING') {
        setIdleWarning(true);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user?.id || String(user.role || '').toLowerCase() !== 'agent') return undefined;

    const pingPresence = () => {
      apiClient.post('/agents/me/presence').catch(() => {});
    };

    pingPresence();
    const interval = setInterval(pingPresence, 60_000);
    return () => clearInterval(interval);
  }, [user?.id, user?.role]);

  const applyAuthenticatedUser = (authData) => {
    if (user && authData?.user && user.id !== authData.user.id) {
      sessionCoordinator.broadcastSessionEvent('ACCOUNT_SWITCH', { user: authData.user });
    }
    setUser(authData?.user || null);
    setIdleWarning(false);
    return authData;
  };

  const loginWithCredentials = async (email, password, rememberMe) => {
    setError(null);
    try {
      const authData = await authService.loginWithCredentials(email, password, rememberMe);
      return applyAuthenticatedUser(authData);
    } catch (err) {
      setError(err?.message || 'Sign-in failed');
      throw err;
    }
  };

  const registerUser = async (payload) => {
    setError(null);
    const authData = await authService.registerUser(payload);
    return applyAuthenticatedUser(authData);
  };

  const logout = async () => {
    sessionCoordinator.broadcastSessionEvent('LOGOUT');
    await authService.logout();
    setUser(null);
    setError(null);
    setIdleWarning(false);
  };

  const validateSession = async () => {
    const authUser = await authService.validateSession();
    setUser(authUser);
    return authUser;
  };

  const refreshSession = async (refreshToken) => {
    setError(null);
    const authData = await sessionCoordinator.executeSerializedRefresh(() =>
      authService.refreshSession(refreshToken)
    );
    setUser(authData.user);
    setIdleWarning(false);
    return authData;
  };

  // Keep backward compatibility
  const login = loginWithCredentials;
  const register = async (email, password, metadata) => {
    return registerUser({ email, password, fullName: metadata?.fullName, role: metadata?.role });
  };
  const verifyRegistrationOtp = async (payload) => {
    setError(null);
    const authData = await authService.verifyRegistrationOtp(payload);
    return applyAuthenticatedUser(authData);
  };
  const completeRegistration = async (payload) => {
    setError(null);
    const authData = await authService.completeRegistration(payload);
    return applyAuthenticatedUser(authData);
  };
  const googleLogin = async (idToken, role = 'client') => {
    setError(null);
    try {
      const authData = await authService.googleLogin(idToken, role);
      return applyAuthenticatedUser(authData);
    } catch (err) {
      setError(err?.message || 'Google sign-in failed');
      throw err;
    }
  };

  const hasRole = (role) => authHasRole(user, role);
  const can = (perm) => authCan(user, perm);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    loading,
    error,
    idleWarning,
    loginWithCredentials,
    registerUser,
    verifyRegistrationOtp,
    completeRegistration,
    logout,
    refreshSession,
    validateSession,
    hasRole,
    can,
    // Aliases
    login,
    register,
    googleLogin,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
