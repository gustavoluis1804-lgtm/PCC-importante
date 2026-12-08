import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import authService from '../services/authService';
import { AUTH_USER_KEY, getAuthToken, setAuthToken } from '../services/api';

const AuthContext = createContext(null);
const TERMS_ACCEPTANCE_VERSION = '1';

function getTermsAcceptanceKey(userId) {
  return `ict_terms_accepted_${userId}`;
}

function readStoredUser() {
  try {
    const raw =
      localStorage.getItem(AUTH_USER_KEY) || sessionStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && 'senha_hash' in parsed) {
      const { senha_hash: _omitted, ...safe } = parsed;
      return safe;
    }
    return parsed;
  } catch {
    return null;
  }
}

function storeUser(user, { persist = true } = {}) {
  try {
    localStorage.removeItem(AUTH_USER_KEY);
    sessionStorage.removeItem(AUTH_USER_KEY);
    if (!user) return;
    const { senha_hash: _omitted, ...safe } = user;
    if (persist) {
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(safe));
    } else {
      sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(safe));
    }
  } catch {
    // Ignora falhas de armazenamento
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredUser());
  const [authLoading, setAuthLoading] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const verifySession = useCallback(async () => {
    const token = getAuthToken();
    if (!token) return;
    setAuthLoading(true);
    try {
      const me = await authService.me();
      if (me) {
        const persist = Boolean(localStorage.getItem(AUTH_USER_KEY));
        setUser(me);
        storeUser(me, { persist });
      }
    } catch {
      // Mantém estado consistente caso Supabase esteja indisponível
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    verifySession();
  }, [verifySession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setAuthToken('');
      setUser(null);
      storeUser(null);
    };
    window.addEventListener('ict:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('ict:unauthorized', handleUnauthorized);
  }, []);

  const login = useCallback(async ({ email, senha, remember = true }) => {
    setAuthLoading(true);
    try {
      const result = await authService.login({ email, senha });
      if (result.token) {
        setAuthToken(result.token, { persist: remember });
      }
      if (result.usuario) {
        setUser(result.usuario);
        storeUser(result.usuario, { persist: remember });
      }
      setLoginModalOpen(false);
      return result;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    storeUser(null);
  }, []);

  const hasAcceptedTerms = useCallback(() => {
    if (!user?.id_usuario) return false;
    try {
      return (
        localStorage.getItem(getTermsAcceptanceKey(user.id_usuario)) ===
        TERMS_ACCEPTANCE_VERSION
      );
    } catch {
      return false;
    }
  }, [user]);

  const acceptTerms = useCallback(() => {
    if (!user?.id_usuario) {
      throw new Error('Faça login para aceitar os termos de uso.');
    }
    localStorage.setItem(
      getTermsAcceptanceKey(user.id_usuario),
      TERMS_ACCEPTANCE_VERSION
    );
  }, [user]);

  const isAuthenticated = Boolean(user && getAuthToken());

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        authLoading,
        loginModalOpen,
        openLoginModal: () => setLoginModalOpen(true),
        closeLoginModal: () => setLoginModalOpen(false),
        login,
        logout,
        verifySession,
        hasAcceptedTerms,
        acceptTerms,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
