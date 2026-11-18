// Shared auth UI primitives used across Login + Signup screens

import React from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  TextInputProps,
} from 'react-native';
import { Colors, Layout } from '../../constants';

// ── AuthInput ────────────────────────────────────────────────────

interface AuthInputProps extends TextInputProps {
  label: string;
  error?: string;
  leftIcon?: string;
  rightElement?: React.ReactNode;
}

export function AuthInput({
  label,
  error,
  leftIcon,
  rightElement,
  style,
  ...rest
}: AuthInputProps) {
  return (
    <View style={inputStyles.wrapper}>
      <Text style={inputStyles.label}>{label}</Text>
      <View style={[inputStyles.row, error ? inputStyles.rowError : null]}>
        {leftIcon && <Text style={inputStyles.leftIcon}>{leftIcon}</Text>}
        <TextInput
          style={[inputStyles.input, style]}
          placeholderTextColor={Colors.text.muted}
          selectionColor={Colors.accent.primary}
          {...rest}
        />
        {rightElement}
      </View>
      {error ? <Text style={inputStyles.errorText}>{error}</Text> : null}
    </View>
  );
}

const inputStyles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text.secondary,
    letterSpacing: 0.3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bg.elevated,
    borderRadius: Layout.radius.lg,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 14,
    height: 52,
    gap: 10,
  },
  rowError: {
    borderColor: Colors.verdict.skipIt,
  },
  leftIcon: {
    fontSize: 18,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: Colors.text.primary,
    paddingVertical: 0,
  },
  errorText: {
    fontSize: 12,
    color: Colors.verdict.skipIt,
    marginTop: 2,
  },
});

// ── PrimaryButton ─────────────────────────────────────────────────

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'filled' | 'outline';
}

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'filled',
}: PrimaryButtonProps) {
  const isFilled = variant === 'filled';
  return (
    <TouchableOpacity
      style={[
        btnStyles.btn,
        isFilled ? btnStyles.filled : btnStyles.outline,
        (disabled || loading) && btnStyles.disabled,
      ]}
      onPress={onPress}
      activeOpacity={0.8}
      disabled={disabled || loading}
    >
      {loading ? (
        <ActivityIndicator color={isFilled ? '#fff' : Colors.accent.primary} size="small" />
      ) : (
        <Text style={[btnStyles.label, !isFilled && btnStyles.labelOutline]}>
          {label}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const btnStyles = StyleSheet.create({
  btn: {
    height: 54,
    borderRadius: Layout.radius.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filled: {
    backgroundColor: Colors.accent.primary,
  },
  outline: {
    borderWidth: 1.5,
    borderColor: Colors.accent.primary,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.3,
  },
  labelOutline: {
    color: Colors.accent.primary,
  },
});

// ── GoogleButton ─────────────────────────────────────────────────

export function GoogleButton({
  label = 'Continue with Google',
  onPress,
  loading = false,
}: {
  label?: string;
  onPress: () => void;
  loading?: boolean;
}) {
  return (
    <TouchableOpacity
      style={googleStyles.btn}
      onPress={onPress}
      activeOpacity={0.85}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator color={Colors.text.primary} size="small" />
      ) : (
        <View style={googleStyles.content}>
          <View style={googleStyles.gIconContainer}>
            <Text style={googleStyles.gLetter}>G</Text>
          </View>
          <Text style={googleStyles.label}>{label}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const googleStyles = StyleSheet.create({
  btn: {
    height: 54,
    borderRadius: Layout.radius.lg,
    backgroundColor: Colors.bg.elevated,
    borderWidth: 1,
    borderColor: Colors.border.default,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  gIconContainer: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gLetter: {
    fontSize: 15,
    fontWeight: '900',
    color: '#EA4335',
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text.primary,
  },
});

// ── OtpInput — 6 individual boxes ────────────────────────────────

interface OtpInputProps {
  value: string;
  onChange: (val: string) => void;
  length?: number;
}

export function OtpInput({ value, onChange, length = 6 }: OtpInputProps) {
  const inputRef = React.useRef<React.ElementRef<typeof TextInput>>(null);
  const digits = value.split('').concat(Array(length).fill('')).slice(0, length);

  return (
    <TouchableOpacity activeOpacity={1} onPress={() => inputRef.current?.focus()}>
      <View style={otpStyles.row}>
        {digits.map((digit, i) => (
          <View
            key={i}
            style={[
              otpStyles.box,
              i === value.length && otpStyles.boxActive,
              digit ? otpStyles.boxFilled : null,
            ]}
          >
            <Text style={otpStyles.digit}>{digit}</Text>
          </View>
        ))}
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        maxLength={length}
        style={otpStyles.hiddenInput}
        caretHidden
      />
    </TouchableOpacity>
  );
}

const otpStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  box: {
    width: 48,
    height: 56,
    borderRadius: Layout.radius.md,
    backgroundColor: Colors.bg.elevated,
    borderWidth: 1.5,
    borderColor: Colors.border.default,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boxActive: {
    borderColor: Colors.accent.primary,
    backgroundColor: Colors.bg.cardHover,
  },
  boxFilled: {
    borderColor: Colors.accent.primary,
  },
  digit: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
});
