import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { DataMode, HAS_LIVE, Session, getMode } from '../core';
import { useApp } from '../context/AppContext';
import { Button, Input, Segmented } from '../components/ui';
import { colors, radii, shadow, spacing } from '../theme';
import { getErrorMessage } from '../utils/format';

type Role = Session['role'];

const DEMO: Record<Role, string> = { patient: '+77010000001', doctor: '+77010000002' };

export function LoginScreen() {
  const { signIn } = useApp();
  const insets = useSafeAreaInsets();
  const [role, setRole] = useState<Role>('patient');
  const [mode, setMode] = useState<DataMode>(getMode());
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (loading) return;
    if (!phone.trim() || !password) {
      setError('Введите номер телефона и пароль');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Введите корректный номер телефона');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signIn(role, phone, password, mode);
    } catch (e) {
      setError(getErrorMessage(e, 'Не удалось войти'));
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setPhone(DEMO[role]);
    setPassword('1234');
    setError(null);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[st.wrap, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={st.logo}>
          <Ionicons name="medical" size={30} color={colors.white} />
        </View>
        <Text style={st.title}>MyDoc</Text>
        <Text style={st.subtitle}>Записи, протоколы и документы{'\n'}всех ваших клиник в одном приложении</Text>

        <View style={st.card}>
          <Segmented
            value={role}
            onChange={(r) => { setRole(r); setError(null); }}
            options={[{ value: 'patient', label: 'Я пациент' }, { value: 'doctor', label: 'Я врач' }]}
          />

          <View style={{ height: spacing.lg }} />

          <Input
            label="Номер WhatsApp"
            icon="logo-whatsapp"
            placeholder="+7 7__ ___ __ __"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            autoComplete="tel"
            editable={!loading}
          />
          <Input
            label="Пароль"
            icon="lock-closed-outline"
            placeholder="Введите пароль"
            secureTextEntry={!showPass}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
            returnKeyType="go"
            editable={!loading}
            right={
              <Pressable
                onPress={() => setShowPass((v) => !v)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={showPass ? 'Скрыть пароль' : 'Показать пароль'}
              >
                <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
              </Pressable>
            }
          />

          {error ? (
            <View style={st.error} accessibilityLiveRegion="polite">
              <Ionicons name="alert-circle" size={18} color={colors.danger} />
              <Text style={st.errorText}>{error}</Text>
            </View>
          ) : null}

          <Button title="Войти" onPress={submit} loading={loading} style={{ marginTop: spacing.sm }} />

          <Text style={st.hint}>
            {role === 'patient'
              ? 'Пароль приходит в WhatsApp после первой записи в клинику'
              : 'Пароль выдаёт главный управляющий клиники'}
          </Text>
        </View>

        {HAS_LIVE ? (
          <View style={st.modeBox}>
            <Text style={st.modeLabel}>Источник данных</Text>
            <Segmented
              value={mode}
              onChange={(m) => { setMode(m); setError(null); }}
              options={[{ value: 'live', label: 'Сервер MyDoc' }, { value: 'demo', label: 'Демо-данные' }]}
            />
          </View>
        ) : null}

        {mode === 'demo' ? (
          <Pressable
            onPress={fillDemo}
            accessibilityRole="button"
            accessibilityLabel="Заполнить тестовые данные для входа"
            style={({ pressed }) => [st.demo, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="flask-outline" size={18} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={st.demoTitle}>Тестовый вход</Text>
              <Text style={st.demoText}>{DEMO[role]} · пароль 1234</Text>
            </View>
            <Text style={st.demoAction}>Заполнить</Text>
          </Pressable>
        ) : (
          <View style={st.demo}>
            <Ionicons name="server-outline" size={18} color={colors.primary} />
            <Text style={[st.demoText, { flex: 1 }]}>
              Номер {role === 'patient' ? 'пациента' : 'врача'} из тестовой базы MyDoc, пароль 1234
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.xl, flexGrow: 1 },
  logo: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  title: { fontSize: 30, fontWeight: '800', color: colors.text, textAlign: 'center', marginTop: spacing.lg, letterSpacing: -0.5 },
  subtitle: { fontSize: 15, color: colors.textSecondary, textAlign: 'center', marginTop: 6, lineHeight: 21 },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: spacing.xl, marginTop: spacing.xxl, ...shadow },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.dangerSoft, borderRadius: radii.sm, padding: 12, marginBottom: spacing.md },
  errorText: { flex: 1, color: colors.danger, fontSize: 14, fontWeight: '600' },
  hint: { fontSize: 13, color: colors.textMuted, textAlign: 'center', marginTop: spacing.md, lineHeight: 18 },
  modeBox: { marginTop: spacing.lg, gap: 8 },
  modeLabel: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginLeft: 4 },
  demo: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.lg, padding: 14, borderRadius: radii.md, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primaryBorder, borderStyle: 'dashed' },
  demoTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  demoText: { fontSize: 13, color: colors.textSecondary, marginTop: 1 },
  demoAction: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
