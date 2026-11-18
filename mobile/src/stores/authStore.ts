// Auth state store — Zustand
// Manages signup flow data, session, and OTP state

import { create } from 'zustand';

export interface SignupDraft {
  // Step 1
  name: string;
  username: string;
  age: string;
  email: string;
  // Step 2
  phone: string;
  password: string;
  otp: string;
}

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  phone: string;
  email: string;
  age: number;
  avatarUrl?: string;
  token: string;
}

interface AuthStore {
  // Session
  user: AuthUser | null;
  isLoggedIn: boolean;

  // Signup draft (persisted across steps)
  signupDraft: SignupDraft;
  updateSignupDraft: (fields: Partial<SignupDraft>) => void;
  resetSignupDraft: () => void;

  // OTP state
  otpSent: boolean;
  otpVerified: boolean;
  otpCountdown: number;
  setOtpSent: (sent: boolean) => void;
  setOtpVerified: (verified: boolean) => void;
  setOtpCountdown: (seconds: number) => void;

  // Actions
  login: (user: AuthUser) => void;
  logout: () => void;
}

const EMPTY_DRAFT: SignupDraft = {
  name: '',
  username: '',
  age: '',
  email: '',
  phone: '',
  password: '',
  otp: '',
};

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  isLoggedIn: false,

  signupDraft: { ...EMPTY_DRAFT },

  updateSignupDraft: (fields) =>
    set((state) => ({
      signupDraft: { ...state.signupDraft, ...fields },
    })),

  resetSignupDraft: () =>
    set({ signupDraft: { ...EMPTY_DRAFT }, otpSent: false, otpVerified: false }),

  otpSent: false,
  otpVerified: false,
  otpCountdown: 0,

  setOtpSent: (sent) => set({ otpSent: sent }),
  setOtpVerified: (verified) => set({ otpVerified: verified }),
  setOtpCountdown: (seconds) => set({ otpCountdown: seconds }),

  login: (user) => set({ user, isLoggedIn: true }),
  logout: () => set({ user: null, isLoggedIn: false, signupDraft: { ...EMPTY_DRAFT } }),
}));

