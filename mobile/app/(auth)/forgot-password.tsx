import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';

export default function ForgotPasswordScreen() {
  const { forgotPassword, resetPassword } = useAuth();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [userId, setUserId] = useState('');
  const [sentEmail, setSentEmail] = useState('');

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [countdown, setCountdown] = useState(60);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const otpInputRefs = [
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
  ];

  useEffect(() => {
    let timer: any = null;
    if (step === 'reset' && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((c) => (c > 0 ? c - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [step, countdown]);

  // ── Step 1: Request Reset Code ────────────────────────────────
  const handleRequestCode = async () => {
    if (!identifier.trim()) {
      setErrorMessage('Please enter your Gmail address or username');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const res = await forgotPassword(identifier.trim());
      setUserId(res.userId);
      setSentEmail(res.email);
      setCountdown(60);
      setStep('reset');
      Alert.alert(
        'Code Sent',
        `A 6-digit password reset code has been sent to ${res.email}.`
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to send password reset code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Step 2: Verify Code & Set New Password ─────────────────────
  const handleResetPassword = async () => {
    const code = otp.join('').trim();
    if (code.length !== 6) {
      setErrorMessage('Please enter the full 6-digit code');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const res = await resetPassword(userId, code, newPassword);
      Alert.alert('Success', res.message, [
        {
          text: 'Sign In Now',
          onPress: () => router.replace('/(auth)/login'),
        },
      ]);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to reset password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpDigitChange = (index: number, value: string) => {
    const cleaned = value.replace(/[^0-9]/g, '');

    // If pasted multiple digits (typically 6-digit OTP or >= 3 digits)
    if (cleaned.length >= 3) {
      const digits = cleaned.slice(0, 6).split('');
      const newOtp = ['', '', '', '', '', ''];
      digits.forEach((digit, i) => {
        newOtp[i] = digit;
      });
      setOtp(newOtp);
      const targetIndex = Math.min(digits.length - 1, 5);
      otpInputRefs[targetIndex].current?.focus?.();
      return;
    }

    // Single digit entry / typing over existing digit
    const singleDigit = cleaned.length > 0 ? cleaned.charAt(cleaned.length - 1) : '';
    const newOtp = [...otp];
    newOtp[index] = singleDigit;
    setOtp(newOtp);

    if (singleDigit && index < 5) {
      otpInputRefs[index + 1].current?.focus?.();
    }
  };

  const handleOtpKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      otpInputRefs[index - 1].current?.focus?.();
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo Header */}
          <View style={styles.logoSection}>
            <Image
              source={require('../../assets/cineverse_rainbow_logo_transparent_8k.png')}
              style={styles.logoImage}
              contentFit="contain"
            />
            <Text style={styles.cardTitle}>Reset Password</Text>
            <Text style={styles.cardSubtitle}>
              {step === 'request'
                ? 'Enter your registered Gmail or username to receive a 6-digit code'
                : `Enter the 6-digit code sent to ${sentEmail}`}
            </Text>
          </View>

          {/* Minimalist Card */}
          <View style={styles.card}>
            {errorMessage ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {step === 'request' ? (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>EMAIL OR USERNAME</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. user@gmail.com or username"
                    placeholderTextColor="#666666"
                    value={identifier}
                    onChangeText={(val) => {
                      setIdentifier(val);
                      setErrorMessage('');
                    }}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>

                {/* Submit Button */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleRequestCode}
                  disabled={isSubmitting}
                  style={[styles.primaryBtn, isSubmitting && styles.primaryBtnDisabled]}
                >
                  <Text style={styles.primaryBtnText}>
                    {isSubmitting ? 'Sending Code...' : 'Send Reset Code →'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.backLink}
                  onPress={() => router.push('/(auth)/login')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.backLinkText}>← Back to Sign In</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                {/* 6 Digit OTP Input Row */}
                <View style={styles.otpRow}>
                  {otp.map((digit, i) => (
                    <TextInput
                      key={i}
                      ref={otpInputRefs[i]}
                      style={[styles.otpBox, digit ? styles.otpBoxActive : null]}
                      value={digit}
                      onChangeText={(val) => handleOtpDigitChange(i, val)}
                      onKeyPress={({ nativeEvent }) => handleOtpKeyPress(i, nativeEvent.key)}
                      keyboardType="number-pad"
                      maxLength={6}
                      textContentType="oneTimeCode"
                      autoComplete="sms-otp"
                      selectTextOnFocus
                    />
                  ))}
                </View>

                {/* New Password */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>NEW PASSWORD</Text>
                  <View style={styles.passwordContainer}>
                    <TextInput
                      style={styles.passwordInput}
                      placeholder="Minimum 6 characters"
                      placeholderTextColor="#666666"
                      value={newPassword}
                      onChangeText={(val) => {
                        setNewPassword(val);
                        setErrorMessage('');
                      }}
                      secureTextEntry={!showPassword}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      style={styles.toggleBtn}
                      activeOpacity={0.7}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#888888"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Confirm Password */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>CONFIRM PASSWORD</Text>
                  <View style={styles.passwordContainer}>
                    <TextInput
                      style={styles.passwordInput}
                      placeholder="Confirm your new password"
                      placeholderTextColor="#666666"
                      value={confirmPassword}
                      onChangeText={(val) => {
                        setConfirmPassword(val);
                        setErrorMessage('');
                      }}
                      secureTextEntry={!showPassword}
                    />
                  </View>
                </View>

                {/* Submit Reset */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleResetPassword}
                  disabled={isSubmitting}
                  style={[styles.primaryBtn, isSubmitting && styles.primaryBtnDisabled]}
                >
                  <Text style={styles.primaryBtnText}>
                    {isSubmitting ? 'Resetting Password...' : 'Reset Password →'}
                  </Text>
                </TouchableOpacity>

                {/* Countdown / Resend */}
                <View style={styles.resendRow}>
                  {countdown > 0 ? (
                    <Text style={styles.resendText}>
                      Resend code in <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{countdown}s</Text>
                    </Text>
                  ) : (
                    <TouchableOpacity onPress={handleRequestCode}>
                      <Text style={styles.resendLink}>Resend Code</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.backLink}
                  onPress={() => setStep('request')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.backLinkText}>Change Email / Details</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#000000',
  },
  flex: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 40,
    alignItems: 'center',
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoImage: {
    width: 320,
    height: 95,
    maxWidth: '90%',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#888888',
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 10,
  },
  card: {
    width: '100%',
    backgroundColor: '#0A0A0A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222222',
    padding: 24,
  },
  errorBanner: {
    backgroundColor: '#1A0D0D',
    borderWidth: 1,
    borderColor: '#4A1515',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#888888',
    letterSpacing: 1,
    marginBottom: 8,
  },
  textInput: {
    height: 48,
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: '#262626',
    borderRadius: 10,
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 15,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: '#262626',
    borderRadius: 10,
    paddingHorizontal: 14,
  },
  passwordInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
  },
  toggleBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  toggleBtnText: {
    color: '#AAAAAA',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  primaryBtn: {
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnDisabled: {
    opacity: 0.5,
  },
  primaryBtnText: {
    color: '#000000',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  backLink: {
    alignItems: 'center',
    marginTop: 18,
  },
  backLinkText: {
    color: '#888888',
    fontSize: 13,
    fontWeight: '600',
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 18,
  },
  otpBox: {
    width: 44,
    height: 50,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#262626',
    backgroundColor: '#121212',
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  otpBoxActive: {
    borderColor: '#FFFFFF',
  },
  resendRow: {
    alignItems: 'center',
    marginTop: 16,
  },
  resendText: {
    fontSize: 13,
    color: '#888888',
  },
  resendLink: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    textDecorationLine: 'underline',
  },
});
