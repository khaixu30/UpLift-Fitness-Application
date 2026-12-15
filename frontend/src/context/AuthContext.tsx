import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getMe, login as apiLogin, register as apiRegister } from '../api/auth';
import { getProfile } from '../api/profile';
import { setUnauthorizedHandler } from '../api/client';
import { clearToken, getToken, setToken } from '../storage/token';
import type { Profile, User } from '../types/Schema';

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<Profile | null>;
  setProfileState: (p: Profile | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadSession = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) {
        setUser(null);
        setProfile(null);
        return;
      }
      const [me, prof] = await Promise.all([getMe(), getProfile().catch(() => null)]);
      setUser(me);
      setProfile(prof);
    } catch {
      await clearToken();
      setUser(null);
      setProfile(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setProfile(null);
    });
    void loadSession();
    return () => setUnauthorizedHandler(null);
  }, [loadSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await apiLogin({ email, password });
    await setToken(res.token);
    setUser(res.user);
    const prof = await getProfile().catch(() => null);
    setProfile(prof);
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const res = await apiRegister({ name, email, password });
    await setToken(res.token);
    setUser(res.user);
    setProfile(null);
  }, []);

  const signOut = useCallback(async () => {
    await clearToken();
    setUser(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const prof = await getProfile();
    setProfile(prof);
    return prof;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isLoading,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        setProfileState: setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
