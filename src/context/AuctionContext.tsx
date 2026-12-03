import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  User,
  onIdTokenChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import type { AdminUserRecord, AuctionSnapshot } from '../shared/types';

interface AuctionContextValue {
  snapshot: AuctionSnapshot | null;
  loading: boolean;
  error: string | null;
  wsConnected: boolean;
  firebaseUser: User | null;
  authUser: AdminUserRecord | null;
  authLoading: boolean;
  authError: string | null;
  serverClockOffsetMs: number;
  lastEvent: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshState: () => Promise<void>;
  apiRequest: <T = unknown>(
    path: string,
    options?: RequestInit
  ) => Promise<T>;
}

const AuctionContext = createContext<AuctionContextValue | undefined>(undefined);

export function AuctionProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<AuctionSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<string | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authUser, setAuthUser] = useState<AdminUserRecord | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);

  const idTokenRef = useRef<string | null>(null);

  const applySnapshot = useCallback((next: AuctionSnapshot, eventName?: string) => {
    setSnapshot(next);
    if (next.settings?.serverNow) {
      const serverTime = new Date(next.settings.serverNow).getTime();
      if (Number.isFinite(serverTime)) {
        setServerClockOffsetMs(serverTime - Date.now());
      }
    }
    if (eventName) {
      setLastEvent(eventName);
    }
    setError(null);
    setLoading(false);
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to load auction data');
      }
      const data: AuctionSnapshot = await res.json();
      applySnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach server');
      setLoading(false);
    }
  }, [applySnapshot]);

  const syncProfile = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Session verification failed');
      }
      const data = await res.json();
      setAuthUser(data.user ?? null);
      setAuthError(null);
    } catch (err) {
      setAuthUser(null);
      setAuthError(err instanceof Error ? err.message : 'Auth error');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const token = await user.getIdToken();
          idTokenRef.current = token;
          await syncProfile(token);
        } catch {
          idTokenRef.current = null;
          setAuthUser(null);
          setAuthLoading(false);
        }
      } else {
        idTokenRef.current = null;
        setAuthUser(null);
        setAuthLoading(false);
      }
    });
    return () => unsubscribe();
  }, [syncProfile]);

  useEffect(() => {
    refreshState();

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let unmounted = false;
    let retryDelay = 1000;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (unmounted) return;
        setWsConnected(true);
        retryDelay = 1000;
        refreshState();
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'STATE_SYNC' && msg.snapshot) {
            applySnapshot(msg.snapshot, msg.event);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setWsConnected(false);
        reconnectTimer = window.setTimeout(() => {
          retryDelay = Math.min(8000, retryDelay * 1.5);
          connect();
        }, retryDelay);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      ws?.close();
    };
  }, [applySnapshot, refreshState]);

  const signIn = useCallback(async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const token = await cred.user.getIdToken();
      idTokenRef.current = token;
      await syncProfile(token);
    } catch (err) {
      setAuthLoading(false);
      setAuthError(err instanceof Error ? err.message : 'Sign-in cancelled or failed');
    }
  }, [syncProfile]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    idTokenRef.current = null;
    setAuthUser(null);
    setAuthError(null);
  }, []);

  const apiRequest = useCallback(
    async <T = unknown>(path: string, options: RequestInit = {}): Promise<T> => {
      let token = idTokenRef.current;
      if (auth.currentUser) {
        token = await auth.currentUser.getIdToken();
        idTokenRef.current = token;
      }

      const headers = new Headers(options.headers || {});
      if (!headers.has('Content-Type') && options.body) {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      const res = await fetch(path, {
        ...options,
        headers,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      if (data && typeof data === 'object' && 'snapshot' in data && data.snapshot) {
        applySnapshot(data.snapshot as AuctionSnapshot);
      }

      return data as T;
    },
    [applySnapshot]
  );

  return (
    <AuctionContext.Provider
      value={{
        snapshot,
        loading,
        error,
        wsConnected,
        firebaseUser,
        authUser,
        authLoading,
        authError,
        serverClockOffsetMs,
        lastEvent,
        signIn,
        signOut,
        refreshState,
        apiRequest,
      }}
    >
      {children}
    </AuctionContext.Provider>
  );
}

export function useAuction() {
  const ctx = useContext(AuctionContext);
  if (!ctx) {
    throw new Error('useAuction must be used within AuctionProvider');
  }
  return ctx;
}
