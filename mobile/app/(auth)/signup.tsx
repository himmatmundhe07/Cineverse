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

type SignupStep = 'step1' | 'step2' | 'otp';

export default function SignupScreen() {
  const { register, verifyOtp, resendOtp } = useAuth();

  const [step, setStep] = useState<SignupStep>('step1');

  // Step 1: Full Name, Username, Age, Email
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [age, setAge] = useState('');
  const [email, setEmail] = useState('');

  // Step 2: Phone, Password, Confirm Password
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP State
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [registeredUserId, setRegisteredUserId] = useState('');
  const [registeredEmail, setRegisteredEmail] = useState('');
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
    if (step === 'otp' && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((c) => (c > 0 ? c - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [step, countdown]);

  // ── Step 1 Validation ─────────────────────────────────────────
  const handleProceedToStep2 = () => {
    if (!name.trim() || name.trim().length < 2) {
      setErrorMessage('Full name must be at least 2 characters');
      return;
    }
    if (!username.trim() || username.trim().length < 3) {
      setErrorMessage('Username must be at least 3 characters');
      return;
    }
    if (!/^[a-z0-9_.]+$/.test(username.toLowerCase())) {
      setErrorMessage('Username can only contain lowercase letters, numbers, _ and .');
      return;
    }
    if (!age.trim() || isNaN(Number(age)) || Number(age) < 6 || Number(age) > 120) {
      setErrorMessage('Please enter a valid age (6-120)');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMessage('Please enter a valid Gmail / email address');
      return;
    }

    setErrorMessage('');
    setStep('step2');
  };

  // ── Step 2: Register & Send OTP ───────────────────────────────
  const handleRegisterAndSendOtp = async () => {
    if (!password || password.length < 6) {
      setErrorMessage('Password must be at least 6 characters');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const response = await register({
        fullName: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        age: parseInt(age.trim(), 10),
        phone: phone.trim() || undefined,
        password,
      });

      setRegisteredUserId(response.userId);
      setRegisteredEmail(response.email);
      setCountdown(60);
      setStep('otp');
      Alert.alert(
        'Code Sent',
        `A 6-digit verification code has been sent to ${response.email}. Please check your inbox.`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to register account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Step 3: Verify OTP ────────────────────────────────────────
  const handleVerifyOtp = async () => {
    const fullCode = otp.join('').trim();
    if (fullCode.length !== 6) {
      setErrorMessage('Please enter the complete 6-digit code');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      await verifyOtp(registeredUserId, fullCode);
      Alert.alert(
        'Account Verified',
        'Your Cineverse account has been verified successfully. Please sign in with your email and password.',
        [
          {
            text: 'Sign In',
            onPress: () => router.replace('/(auth)/login'),
          },
        ]
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Invalid or expired OTP code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Resend OTP ────────────────────────────────────────────────
  const handleResendOtp = async () => {
    if (countdown > 0) return;

    try {
      await resendOtp(registeredUserId);
      setCountdown(60);
      setOtp(['', '', '', '', '', '']);
      otpInputRefs[0].current?.focus?.();
      Alert.alert('Code Resent', `A fresh verification code was sent to ${registeredEmail}`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to resend code.');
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
            <Text style={styles.welcomeTitle}>Create Account</Text>
            <Text style={styles.welcomeSubtitle}>Join the Cineverse movie community</Text>
          </View>

          {/* Minimal Stepper Bar */}
          <View style={styles.stepperContainer}>
            <View style={[styles.stepDot, step === 'step1' && styles.stepDotActive, (step === 'step2' || step === 'otp') && styles.stepDotCompleted]} />
            <View style={[styles.stepLine, (step === 'step2' || step === 'otp') && styles.stepLineActive]} />
            <View style={[styles.stepDot, step === 'step2' && styles.stepDotActive, step === 'otp' && styles.stepDotCompleted]} />
            <View style={[styles.stepLine, step === 'otp' && styles.stepLineActive]} />
            <View style={[styles.stepDot, step === 'otp' && styles.stepDotActive]} />
          </View>

          {/* Minimalist Card */}
          <View style={styles.card}>
            {errorMessage ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* ════════════════ STEP 1: Basic Information ════════════════ */}
            {step === 'step1' && (
              <>
                <Text style={styles.stepHeading}>Step 1: Account Information</Text>

                {/* Full Name */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>FULL NAME</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Himmat Mundhe"
                    placeholderTextColor="#666666"
                    value={name}
                    onChangeText={(val) => {
                      setName(val);
                      setErrorMessage('');
                    }}
                    autoCapitalize="words"
                  />
                </View>

                {/* Username */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>USERNAME</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. himmat_tech"
                    placeholderTextColor="#666666"
                    value={username}
                    onChangeText={(val) => {
                      setUsername(val.toLowerCase());
                      setErrorMessage('');
                    }}
                    autoCapitalize="none"
                  />
                </View>

                {/* Age */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>AGE</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. 24"
                    placeholderTextColor="#666666"
                    value={age}
                    onChangeText={(val) => {
                      setAge(val.replace(/[^0-9]/g, ''));
                      setErrorMessage('');
                    }}
                    keyboardType="numeric"
                  />
                </View>

                {/* Email Address */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>GMAIL / EMAIL ADDRESS</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. user@gmail.com"
                    placeholderTextColor="#666666"
                    value={email}
                    onChangeText={(val) => {
                      setEmail(val);
                      setErrorMessage('');
                    }}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>

                {/* Proceed Button */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleProceedToStep2}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Continue to Password →</Text>
                </TouchableOpacity>

                {/* Switch to Login */}
                <View style={styles.footerRow}>
                  <Text style={styles.footerText}>Already have an account? </Text>
                  <TouchableOpacity
                    onPress={() => router.push('/(auth)/login')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.footerHighlight}>Sign In</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* ════════════════ STEP 2: Password & Phone ════════════════ */}
            {step === 'step2' && (
              <>
                <Text style={styles.stepHeading}>Step 2: Password & Security</Text>

                {/* Phone (Optional) */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>PHONE NUMBER (OPTIONAL)</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. +91 9876543210"
                    placeholderTextColor="#666666"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                  />
                </View>

                {/* Password */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>PASSWORD</Text>
                  <View style={styles.passwordContainer}>
                    <TextInput
                      style={styles.passwordInput}
                      placeholder="Minimum 6 characters"
                      placeholderTextColor="#666666"
                      value={password}
                      onChangeText={(val) => {
                        setPassword(val);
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
                      placeholder="Re-enter your password"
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

                {/* Submit to Send OTP */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleRegisterAndSendOtp}
                  disabled={isSubmitting}
                  style={[styles.primaryBtn, isSubmitting && styles.primaryBtnDisabled]}
                >
                  <Text style={styles.primaryBtnText}>
                    {isSubmitting ? 'Sending Code...' : 'Send Verification Code'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.backLink}
                  onPress={() => setStep('step1')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.backLinkText}>← Back to Step 1</Text>
                </TouchableOpacity>
              </>
            )}

            {/* ════════════════ STEP 3: OTP Verification ════════════════ */}
            {step === 'otp' && (
              <>
                <Text style={styles.stepHeading}>Step 3: Verify Your Email</Text>
                <Text style={styles.otpSubtitle}>
                  We sent a 6-digit verification code to:{'\n'}
                  <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{registeredEmail}</Text>
                </Text>

                {/* 6 Digit OTP Row */}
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

                {/* Verify Button */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleVerifyOtp}
                  disabled={isSubmitting}
                  style={[styles.primaryBtn, isSubmitting && styles.primaryBtnDisabled]}
                >
                  <Text style={styles.primaryBtnText}>
                    {isSubmitting ? 'Verifying...' : 'Verify & Enter Cineverse'}
                  </Text>
                </TouchableOpacity>

                {/* Resend Row */}
                <View style={styles.resendRow}>
                  {countdown > 0 ? (
                    <Text style={styles.resendText}>
                      Resend code in <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{countdown}s</Text>
                    </Text>
                  ) : (
                    <TouchableOpacity onPress={handleResendOtp}>
                      <Text style={styles.resendLink}>Resend Code</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.backLink}
                  onPress={() => setStep('step2')}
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
    paddingTop: 28,
    paddingBottom: 40,
    alignItems: 'center',
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoImage: {
    width: 320,
    height: 95,
    maxWidth: '90%',
    marginBottom: 14,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  welcomeSubtitle: {
    fontSize: 13,
    color: '#888888',
    marginTop: 4,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 18,
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#262626',
  },
  stepDotActive: {
    backgroundColor: '#FFFFFF',
    transform: [{ scale: 1.3 }],
  },
  stepDotCompleted: {
    backgroundColor: '#666666',
  },
  stepLine: {
    width: 32,
    height: 1.5,
    backgroundColor: '#262626',
    marginHorizontal: 8,
  },
  stepLineActive: {
    backgroundColor: '#666666',
  },
  card: {
    width: '100%',
    backgroundColor: '#0A0A0A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222222',
    padding: 24,
  },
  stepHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  otpSubtitle: {
    fontSize: 13,
    color: '#888888',
    marginBottom: 16,
    lineHeight: 18,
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
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
  },
  footerText: {
    color: '#888888',
    fontSize: 14,
  },
  footerHighlight: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    textDecorationLine: 'underline',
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
