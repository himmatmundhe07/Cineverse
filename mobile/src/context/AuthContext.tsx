import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, AuthResponse, RegisterResponse } from '../types/auth';
import { storage } from '../utils/storage';
import { api, setApiAuthToken } from '../api/client';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  register: (data: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    age?: number;
    phone?: string;
  }) => Promise<RegisterResponse>;
  verifyOtp: (userId: string, otp: string) => Promise<AuthResponse>;
  resendOtp: (userId: string) => Promise<{ message: string }>;
  login: (identifier: string, password: string) => Promise<AuthResponse>;
  loginWithGoogle: (payload: { token?: string; userInfo?: any }) => Promise<AuthResponse>;
  forgotPassword: (identifier: string) => Promise<{ message: string; userId: string; email: string }>;
  resetPassword: (userId: string, otp: string, newPassword: string) => Promise<{ message: string }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // ── Session Restore on App Startup ───────────────────────────
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const storedToken = await storage.getToken();
        const storedUser = await storage.getUser();

        if (storedToken) {
          setApiAuthToken(storedToken);
          setToken(storedToken);
          if (storedUser) setUser(storedUser);

          // Verify token against server and hydrate profile
          try {
            const profile = await api.get<User>('/auth/me');
            setUser(profile);
            await storage.setUser(profile);
          } catch (e: any) {
            // If token expired/invalid, clear session
            if (e?.status === 401) {
              setApiAuthToken(null);
              await storage.clearAll();
              setToken(null);
              setUser(null);
            }
          }
        } else {
          setApiAuthToken(null);
        }
      } catch (err) {
        console.error('Failed to restore session:', err);
      } finally {
        setIsLoading(false);
      }
    };

    restoreSession();
  }, []);

  // ── 1. Register ──────────────────────────────────────────────
  const register = async (data: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    age?: number;
    phone?: string;
  }): Promise<RegisterResponse> => {
    const res = await api.post<RegisterResponse>('/auth/register', data);
    return res;
  };

  // ── 2. Verify OTP ────────────────────────────────────────────
  const verifyOtp = async (userId: string, otp: string): Promise<AuthResponse> => {
    // Verifies the user's email; does not persist session so user signs in on Login screen
    const res = await api.post<AuthResponse>('/auth/verify-otp', { userId, otp });
    return res;
  };

  // ── 3. Resend OTP ────────────────────────────────────────────
  const resendOtp = async (userId: string): Promise<{ message: string }> => {
    return await api.post<{ message: string }>('/auth/resend-otp', { userId });
  };

  // ── 4. Login ─────────────────────────────────────────────────
  const login = async (identifier: string, password: string): Promise<AuthResponse> => {
    const res = await api.post<AuthResponse>('/auth/login', { identifier, password });
    if (res.token && res.user) {
      setApiAuthToken(res.token);
      await storage.setToken(res.token);
      await storage.setUser(res.user);
      setToken(res.token);
      setUser(res.user);
    }
    return res;
  };

  // ── 5. Google OAuth ──────────────────────────────────────────
  const loginWithGoogle = async (payload: { token?: string; userInfo?: any }): Promise<AuthResponse> => {
    const res = await api.post<AuthResponse>('/auth/google', payload);
    if (res.token && res.user) {
      setApiAuthToken(res.token);
      await storage.setToken(res.token);
      await storage.setUser(res.user);
      setToken(res.token);
      setUser(res.user);
    }
    return res;
  };

  // ── 5b. Forgot & Reset Password ───────────────────────────────
  const forgotPassword = async (identifier: string) => {
    return await api.post<{ message: string; userId: string; email: string }>('/auth/forgot-password', {
      identifier,
    });
  };

  const resetPassword = async (userId: string, otp: string, newPassword: string) => {
    return await api.post<{ message: string }>('/auth/reset-password', {
      userId,
      otp,
      newPassword,
    });
  };

  // ── 6. Logout & Invalidate Session on Server ───────────────
  const logout = async (): Promise<void> => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // Ignore network errors on logout so user can always log out locally
    } finally {
      setApiAuthToken(null);
      await storage.clearAll();
      setToken(null);
      setUser(null);
    }
  };

  // ── 7. Refresh Profile ───────────────────────────────────────
  const refreshProfile = async (): Promise<void> => {
    try {
      const profile = await api.get<User>('/auth/me');
      setUser(profile);
      await storage.setUser(profile);
    } catch (e) {
      console.warn('Failed to refresh profile:', e);
    }
  };

  const isAuthenticated = !!token && !!user;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated,
        isLoading,
        register,
        verifyOtp,
        resendOtp,
        login,
        loginWithGoogle,
        forgotPassword,
        resetPassword,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
