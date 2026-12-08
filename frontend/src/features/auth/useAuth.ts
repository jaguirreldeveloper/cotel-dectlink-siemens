import { useState, useEffect, useCallback, useRef } from 'react';
import { Operador, AuthState } from './types';
import { can as tienePermiso } from '@/shared/utils/permissions';
import {
  getStoredOperatorToken,
  setStoredOperatorToken,
  clearStoredOperatorToken,
  getStoredOperatorUser,
  setStoredOperatorUser,
  isStoredOperatorTokenPersisted,
  getStoredSessionMeta,
  setStoredSessionMeta,
  apiFetch
} from '@/shared/utils/apiFetch';

const DEFAULT_IDLE_MINUTES = 30;
const WARN_BEFORE_MS = 5 * 60 * 1000;
const ACTIVITY_THROTTLE_MS = 15 * 1000;

type SessionWarning = {
  kind: 'idle' | 'absolute';
  remainingMs: number;
} | null;

function parseMs(iso?: string | null): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export function useAuth() {
  const [state, setState] = useState<AuthState>(() => {
    const token = getStoredOperatorToken();
    const user = getStoredOperatorUser<Operador>();
    return {
      operador: user,
      token,
      isAuthenticated: Boolean(token && user),
      isLoading: Boolean(token),
      isDemoMode: false,
    };
  });
  const [sessionWarning, setSessionWarning] = useState<SessionWarning>(null);

  const idleTimeoutMsRef = useRef(DEFAULT_IDLE_MINUTES * 60 * 1000);
  const absoluteExpiresAtRef = useRef<number | null>(parseMs(getStoredSessionMeta()?.expiresAt));
  const lastActivityRef = useRef<number>(Date.now());
  const warningVisibleRef = useRef(false);
  const expiredRef = useRef(false);

  const persistSessionMeta = useCallback((meta: { expiresAt?: string | null; idleTimeoutMinutes?: number | null }, persist: boolean) => {
    setStoredSessionMeta(meta, persist);
    absoluteExpiresAtRef.current = parseMs(meta.expiresAt);
    if (meta.idleTimeoutMinutes && meta.idleTimeoutMinutes > 0) {
      idleTimeoutMsRef.current = meta.idleTimeoutMinutes * 60 * 1000;
    }
  }, []);

  const clearSessionState = useCallback((message?: string) => {
    clearStoredOperatorToken();
    expiredRef.current = true;
    warningVisibleRef.current = false;
    setSessionWarning(null);
    if (message) {
      try { window.sessionStorage.setItem('cotel_auth_notice', message); } catch { /* ignore */ }
    }
    setState({
      operador: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      isDemoMode: false,
    });
  }, []);

  const expireSession = useCallback((reason: 'idle' | 'absolute') => {
    if (expiredRef.current) return;
    const msg = reason === 'idle'
      ? 'Tu sesión expiró por inactividad. Ingresa nuevamente.'
      : 'Tu sesión expiró por seguridad. Ingresa nuevamente.';
    void apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    clearSessionState(msg);
  }, [clearSessionState]);

  const verifySession = useCallback(async () => {
    const token = getStoredOperatorToken();
    if (!token) {
      setState(prev => ({ ...prev, isLoading: false, isAuthenticated: false }));
      return;
    }

    try {
      const res = await apiFetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json() as { operador: Operador; expiresAt?: string | null; idleTimeoutMinutes?: number | null };
        const persist = isStoredOperatorTokenPersisted();
        setStoredOperatorUser(data.operador, persist);
        const meta = {
          expiresAt: data.expiresAt ?? getStoredSessionMeta()?.expiresAt ?? null,
          idleTimeoutMinutes: data.idleTimeoutMinutes ?? getStoredSessionMeta()?.idleTimeoutMinutes ?? DEFAULT_IDLE_MINUTES,
        };
        persistSessionMeta(meta, persist);
        lastActivityRef.current = Date.now();
        expiredRef.current = false;
        setState({
          operador: data.operador,
          token,
          isAuthenticated: true,
          isLoading: false,
          isDemoMode: false,
        });
      } else {
        clearSessionState(res.status === 401 ? 'Tu sesión expiró. Ingresa nuevamente.' : undefined);
      }
    } catch {
      setState(prev => ({ ...prev, isLoading: false }));
    }
  }, [clearSessionState, persistSessionMeta]);

  useEffect(() => {
    void verifySession();

    const handleUnauthorized = () => {
      clearSessionState('Tu sesión expiró. Ingresa nuevamente.');
    };

    window.addEventListener('cotel-auth-unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('cotel-auth-unauthorized', handleUnauthorized);
    };
  }, [verifySession, clearSessionState]);

  // Idle + absolute expiry watchdog
  useEffect(() => {
    if (!state.isAuthenticated || state.isDemoMode) {
      setSessionWarning(null);
      return;
    }

    const tick = () => {
      if (expiredRef.current) return;
      const now = Date.now();
      const abs = absoluteExpiresAtRef.current;
      const absRemaining = abs ? abs - now : Number.POSITIVE_INFINITY;
      const idleRemaining = (lastActivityRef.current + idleTimeoutMsRef.current) - now;
      const remaining = Math.min(absRemaining, idleRemaining);
      const kind: 'idle' | 'absolute' = absRemaining <= idleRemaining ? 'absolute' : 'idle';

      if (remaining <= 0) {
        setSessionWarning(null);
        warningVisibleRef.current = false;
        expireSession(kind);
        return;
      }

      if (remaining <= WARN_BEFORE_MS) {
        warningVisibleRef.current = true;
        setSessionWarning({ kind, remainingMs: remaining });
      } else {
        warningVisibleRef.current = false;
        setSessionWarning(null);
      }
    };

    let lastTouch = 0;
    const onActivity = () => {
      if (warningVisibleRef.current || expiredRef.current) return;
      const now = Date.now();
      if (now - lastTouch < ACTIVITY_THROTTLE_MS) return;
      lastTouch = now;
      lastActivityRef.current = now;
    };

    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const interval = window.setInterval(tick, 15000);
    tick();

    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity));
      window.clearInterval(interval);
    };
  }, [state.isAuthenticated, state.isDemoMode, expireSession]);

  const keepSessionAlive = useCallback(async () => {
    if (!state.isAuthenticated || state.isDemoMode) return;
    try {
      const res = await apiFetch('/api/auth/me');
      if (!res.ok) {
        clearSessionState('Tu sesión expiró. Ingresa nuevamente.');
        return;
      }
      const data = await res.json() as { expiresAt?: string | null; idleTimeoutMinutes?: number | null };
      const persist = isStoredOperatorTokenPersisted();
      persistSessionMeta({
        expiresAt: data.expiresAt ?? absoluteExpiresAtRef.current ? new Date(absoluteExpiresAtRef.current as number).toISOString() : null,
        idleTimeoutMinutes: data.idleTimeoutMinutes ?? (idleTimeoutMsRef.current / 60000),
      }, persist);
      lastActivityRef.current = Date.now();
      warningVisibleRef.current = false;
      setSessionWarning(null);
    } catch {
      // sin red: al menos reiniciar contador local de inactividad
      lastActivityRef.current = Date.now();
      warningVisibleRef.current = false;
      setSessionWarning(null);
    }
  }, [state.isAuthenticated, state.isDemoMode, clearSessionState, persistSessionMeta]);

  const login = async (email: string, password: string, rememberMe = false): Promise<{ success: boolean; message?: string }> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, remember: rememberMe }),
      });

      const data = await res.json() as { token?: string; operador?: Operador; message?: string; expiresAt?: string; idleTimeoutMinutes?: number };

      if (!res.ok || !data.token || !data.operador) {
        return {
          success: false,
          message: data.message || 'Error al iniciar sesión. Compruebe sus credenciales.',
        };
      }

      setStoredOperatorToken(data.token, rememberMe);
      setStoredOperatorUser(data.operador, rememberMe);
      persistSessionMeta({ expiresAt: data.expiresAt ?? null, idleTimeoutMinutes: data.idleTimeoutMinutes ?? DEFAULT_IDLE_MINUTES }, rememberMe);
      lastActivityRef.current = Date.now();
      warningVisibleRef.current = false;
      expiredRef.current = false;
      setSessionWarning(null);

      setState({
        operador: data.operador,
        token: data.token,
        isAuthenticated: true,
        isLoading: false,
        isDemoMode: false,
      });

      return { success: true };
    } catch {
      return {
        success: false,
        message: 'No fue posible comunicarse con el servidor. Verifique su conexión de red.',
      };
    }
  };

  const logout = () => {
    void apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    clearSessionState();
  };

  const enterDemoMode = () => {
    setState({
      operador: {
        id: 0,
        email: 'invitado@cotel.bo',
        nombre: 'Operador en Modo Consulta',
        role: 'TECNICO',
        activo: true,
      },
      token: null,
      isAuthenticated: true,
      isLoading: false,
      isDemoMode: true,
    });
  };

  return {
    ...state,
    login,
    logout,
    enterDemoMode,
    refreshSession: verifySession,
    sessionWarning,
    keepSessionAlive,
    can: (permiso: string): boolean => tienePermiso(state.operador, permiso),
  };
}
