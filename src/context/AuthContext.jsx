import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { authService } from '@/services/authService';
import { clearTimerSnapshot } from '@/utils/focusTimerUtils';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const loadedUserIdRef = useRef(null);
  const inFlightProfileRef = useRef(null);

  const loadProfile = useCallback(async (authUser, { force = false } = {}) => {
    if (!authUser?.id) {
      loadedUserIdRef.current = null;
      inFlightProfileRef.current = null;
      setProfile(null);
      return null;
    }

    if (!force && loadedUserIdRef.current === authUser.id) {
      return null;
    }

    if (
      !force &&
      inFlightProfileRef.current &&
      inFlightProfileRef.current.userId === authUser.id
    ) {
      return inFlightProfileRef.current.promise;
    }

    const promise = (async () => {
      try {
        const profileData = await authService.ensureProfile(authUser);
        loadedUserIdRef.current = authUser.id;
        setProfile(profileData);
        return profileData;
      } catch {
        setProfile(null);
        return null;
      } finally {
        if (inFlightProfileRef.current?.userId === authUser.id) {
          inFlightProfileRef.current = null;
        }
      }
    })();

    inFlightProfileRef.current = { userId: authUser.id, promise };
    return promise;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    const initAuth = async () => {
      try {
        const {
          data: { session: initialSession },
        } = await supabase.auth.getSession();

        if (!mounted) return;
        setSession(initialSession);
        setUser(initialSession?.user ?? null);

        if (initialSession?.user) {
          await loadProfile(initialSession.user);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
        loadedUserIdRef.current = null;
        inFlightProfileRef.current = null;
      }

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        if (loadedUserIdRef.current !== nextSession.user.id) {
          await loadProfile(nextSession.user);
        }
      } else {
        loadedUserIdRef.current = null;
        setProfile(null);
      }

      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return null;
    const updated = await authService.fetchProfile(user.id);
    loadedUserIdRef.current = user.id;
    setProfile(updated);
    return updated;
  }, [user]);

  const updateProfile = useCallback(
    async (updates) => {
      if (!user?.id) {
        throw new Error('You must be signed in to update your profile.');
      }
      const updated = await authService.updateProfile(user.id, updates);
      loadedUserIdRef.current = user.id;
      setProfile(updated);
      return updated;
    },
    [user]
  );

  const signOut = useCallback(async () => {
    const activeUserId = user?.id;
    await authService.signOut();
    clearTimerSnapshot(activeUserId);
    loadedUserIdRef.current = null;
    inFlightProfileRef.current = null;
    setSession(null);
    setUser(null);
    setProfile(null);
    setIsPasswordRecovery(false);
  }, [user?.id]);

  const value = useMemo(
    () => ({
      session,
      user,
      profile,
      loading,
      isConfigured: isSupabaseConfigured,
      isAuthenticated: Boolean(user),
      isPasswordRecovery,
      clearPasswordRecovery: () => setIsPasswordRecovery(false),
      refreshProfile,
      updateProfile,
      signOut,
    }),
    [
      session,
      user,
      profile,
      loading,
      isPasswordRecovery,
      refreshProfile,
      updateProfile,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
