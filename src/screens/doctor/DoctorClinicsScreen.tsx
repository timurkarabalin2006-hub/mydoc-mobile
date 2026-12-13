import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { isDemo, resetDemo } from '../../core';
import { useApp } from '../../context/AppContext';
import { Avatar, Button, Card, EmptyView, ErrorView, IconCircle, LoadingView, Screen, SectionTitle } from '../../components/ui';
import { colors, spacing } from '../../theme';
import { getErrorMessage } from '../../utils/format';

export function DoctorClinicsScreen() {
  const { session, clinics, selectedClinic, selectClinic, clinicsLoading, clinicsError, reloadClinics, signOut } = useApp();

  const askLogout = () =>
    Alert.alert('Выйти из аккаунта?', undefined, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Выйти', style: 'destructive', onPress: () => void signOut() },
    ]);

  const askReset = () =>
    Alert.alert('Сбросить демо-данные?', 'Записи и протоколы вернутся к исходному набору', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Сбросить',
        style: 'destructive',
        onPress: async () => {
          try {
            await resetDemo();
            Alert.alert('Готово', 'Демо-данные сброшены');
          } catch (e) {
            Alert.alert('Не удалось сбросить', getErrorMessage(e));
          }
        },
      },
    ]);

  return (
    <Screen title="Профиль">
      <Card style={st.hero}>
        <Avatar name={session?.name ?? ''} size={72} />
        <Text style={st.name}>{session?.name}</Text>
        <View style={st.role}>
          <Ionicons name="medkit" size={14} color={colors.primary} />
          <Text style={st.roleText}>Врач</Text>
        </View>
      </Card>

      <SectionTitle>Доступные клиники</SectionTitle>
      {clinicsLoading && !clinics.length ? (
        <LoadingView />
      ) : clinicsError ? (
        <ErrorView message={clinicsError} onRetry={reloadClinics} />
      ) : !clinics.length ? (
        <EmptyView icon="business-outline" title="Нет доступных клиник" action="Обновить" onAction={reloadClinics} />
      ) : (
        <Card style={{ paddingVertical: 4 }}>
          {clinics.map((c, i) => {
            const active = c.id === selectedClinic?.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => selectClinic(c)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[st.row, i < clinics.length - 1 && st.divider]}
              >
                <IconCircle name="business-outline" bg={active ? colors.primarySoft : colors.surfaceAlt} color={active ? colors.primary : colors.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={st.clinic}>{c.name}</Text>
                  {c.address ? <Text style={st.addr}>{c.address}</Text> : null}
                </View>
                {active ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </Card>
      )}
      <Text style={st.note}>Вы видите только клиники, в которых вам выданы права</Text>

      {isDemo() ? (
        <Button title="Сбросить демо-данные" variant="secondary" icon="refresh" onPress={askReset} style={{ marginTop: spacing.xl }} />
      ) : null}
      <Button title="Выйти" variant="danger" icon="log-out-outline" onPress={askLogout} style={{ marginTop: spacing.md }} />
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: spacing.xl },
  name: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: spacing.md, textAlign: 'center' },
  role: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  roleText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  clinic: { fontSize: 15, fontWeight: '700', color: colors.text },
  addr: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  note: { fontSize: 13, color: colors.textMuted, marginTop: spacing.sm, paddingHorizontal: 4 },
});
