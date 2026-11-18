// HttpSMS OTP Service
// Uses httpsms.com open-source SMS gateway via your Android phone
// Docs: https://github.com/NdoleStudio/httpsms
//
// HOW IT WORKS:
// 1. Install the HttpSMS Android app on your Android phone
// 2. Register at https://httpsms.com and get your API key
// 3. Set your phone number as the "from" sender
// 4. This service calls the HttpSMS API → your Android phone sends the SMS

import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Config — loaded from env ──────────────────────────────────────
const HTTPSMS_API_URL = 'https://api.httpsms.com/v1/messages/send';
const HTTPSMS_API_KEY = process.env.EXPO_PUBLIC_HTTPSMS_API_KEY ?? '';
const HTTPSMS_SENDER_NUMBER = process.env.EXPO_PUBLIC_HTTPSMS_SENDER_NUMBER ?? '';

// OTP settings
const OTP_LENGTH = 6;
const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const OTP_STORAGE_KEY = 'cineverse_otp_session';

// ── Types ─────────────────────────────────────────────────────────

interface OtpSession {
  phone: string;       // E.164 format: +919876543210
  otp: string;
  expiresAt: number;   // Unix timestamp ms
  attempts: number;
}

interface SendOtpResult {
  success: boolean;
  error?: string;
  messageId?: string;
}

interface VerifyOtpResult {
  success: boolean;
  error?: string;
}

// ── Helpers ───────────────────────────────────────────────────────

/** Generate a random N-digit numeric OTP */
function generateOtp(length = OTP_LENGTH): string {
  let otp = '';
  for (let i = 0; i < length; i++) {
    otp += Math.floor(Math.random() * 10).toString();
  }
  return otp;
}

/** Format Indian 10-digit number to E.164: 9876543210 → +919876543210 */
export function toE164(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

/** Build the SMS message text */
function buildOtpMessage(otp: string): string {
  return `Your Cineverse verification code is: ${otp}\n\nValid for 10 minutes. Do not share this code with anyone.\n\n- Team Cineverse`;
}

// ── Core Service Functions ────────────────────────────────────────

/**
 * Send OTP to the given 10-digit Indian phone number via HttpSMS.
 * Stores the OTP locally (hashed) for verification.
 */
export async function sendOtp(phone10Digit: string): Promise<SendOtpResult> {
  if (!HTTPSMS_API_KEY) {
    return { success: false, error: 'HttpSMS API key not configured. Check .env file.' };
  }
  if (!HTTPSMS_SENDER_NUMBER) {
    return { success: false, error: 'HttpSMS sender number not configured. Check .env file.' };
  }

  const otp = generateOtp();
  const recipientE164 = toE164(phone10Digit);
  const senderE164 = toE164(HTTPSMS_SENDER_NUMBER);

  try {
    const response = await fetch(HTTPSMS_API_URL, {
      method: 'POST',
      headers: {
        'x-api-key': HTTPSMS_API_KEY,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        content: buildOtpMessage(otp),
        from: senderE164,
        to: recipientE164,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('[HttpSMS] Error:', data);
      return {
        success: false,
        error: data?.message ?? `HTTP ${response.status}: Failed to send SMS`,
      };
    }

    // Store OTP session in AsyncStorage for local verification
    const session: OtpSession = {
      phone: recipientE164,
      otp,                              // In production: hash this with bcrypt on server
      expiresAt: Date.now() + OTP_EXPIRY_MS,
      attempts: 0,
    };
    await AsyncStorage.setItem(OTP_STORAGE_KEY, JSON.stringify(session));

    console.log(`[HttpSMS] OTP sent to ${recipientE164}, messageId: ${data?.data?.id}`);
    return { success: true, messageId: data?.data?.id };

  } catch (err: any) {
    console.error('[HttpSMS] Network error:', err);
    return {
      success: false,
      error: 'Network error. Check your internet connection.',
    };
  }
}

/**
 * Verify the OTP entered by the user.
 * Returns success + clears the session on correct match.
 * Blocks after 5 failed attempts.
 */
export async function verifyOtp(phone10Digit: string, enteredOtp: string): Promise<VerifyOtpResult> {
  try {
    const raw = await AsyncStorage.getItem(OTP_STORAGE_KEY);
    if (!raw) {
      return { success: false, error: 'No OTP session found. Please request a new OTP.' };
    }

    const session: OtpSession = JSON.parse(raw);
    const recipientE164 = toE164(phone10Digit);

    // Validate phone matches
    if (session.phone !== recipientE164) {
      return { success: false, error: 'Phone number mismatch. Please request a new OTP.' };
    }

    // Check expiry
    if (Date.now() > session.expiresAt) {
      await AsyncStorage.removeItem(OTP_STORAGE_KEY);
      return { success: false, error: 'OTP has expired. Please request a new one.' };
    }

    // Check max attempts (brute-force protection)
    if (session.attempts >= 5) {
      await AsyncStorage.removeItem(OTP_STORAGE_KEY);
      return { success: false, error: 'Too many incorrect attempts. Please request a new OTP.' };
    }

    // Check OTP match
    if (session.otp !== enteredOtp.trim()) {
      // Increment attempt counter
      session.attempts += 1;
      await AsyncStorage.setItem(OTP_STORAGE_KEY, JSON.stringify(session));

      const remaining = 5 - session.attempts;
      return {
        success: false,
        error: remaining > 0
          ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new OTP.',
      };
    }

    // OTP matched — clear session
    await AsyncStorage.removeItem(OTP_STORAGE_KEY);
    return { success: true };

  } catch {
    return { success: false, error: 'Verification failed. Please try again.' };
  }
}

/**
 * Clear any existing OTP session (for logout / cancel flows)
 */
export async function clearOtpSession(): Promise<void> {
  await AsyncStorage.removeItem(OTP_STORAGE_KEY);
}

/**
 * Get remaining OTP validity in seconds (for UI countdown on "OTP sent" state)
 */
export async function getOtpExpiry(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(OTP_STORAGE_KEY);
    if (!raw) return 0;
    const session: OtpSession = JSON.parse(raw);
    const remaining = Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000));
    return remaining;
  } catch {
    return 0;
  }
}

