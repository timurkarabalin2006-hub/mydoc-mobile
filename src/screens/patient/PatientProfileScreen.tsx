import React from 'react';
import { Alert, StyleSheet, Text } from 'react-native';

import { getPatient, isDemo, patientIdFor, resetDemo } from '../../core';
import { useApp } from '../../context/AppContext';
import { Avatar, Button, Card, ClinicGate, ErrorView, InfoRow, LoadingView, Screen, SectionTitle } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { colors, spacing } from '../../theme';
import { formatBirthDateRu, getErrorMessage } from '../../utils/format';

const maskIin = (iin: string) => (iin.length === 12 ? `${iin.slice(0, 6)}••••${iin.slice(-2)}` : iin || 'Не указан');

export function PatientProfileScreen() {
  const { session, clinics, selectedClinic, signOut } = useApp();
  const clinicId = selectedClinic?.id;
  const q = useQuery(session && clinicId ? `profile:${clinicId}` : null, () => getPatient(patientIdFor(session!, clinicId)));
  const patient = q.data;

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
            await q.reload();
            Alert.alert('Готово', 'Демо-данные сброшены');
          } catch (e) {
            Alert.alert('Не удалось сбросить', getErrorMessage(e));
          }
        },
      },
    ]);

  return (
    <Screen title="Профиль">
      <ClinicGate>
        {q.loading && !patient ? (
          <LoadingView />
        ) : q.error ? (
          <ErrorView message={q.error} onRetry={q.reload} />
        ) : patient ? (
          <>
            <Card style={st.hero}>
              <Avatar name={patient.fullName} size={72} />
              <Text style={st.name}>{patient.fullName}</Text>
              <Text style={st.role}>Пациент</Text>
            </Card>

            <SectionTitle>Личные данные</SectionTitle>
            <Card style={{ paddingVertical: 0 }}>
              <InfoRow icon="card-outline" label="ИИН" value={maskIin(patient.iin)} />
              <InfoRow icon="gift-outline" label="Дата рождения" value={formatBirthDateRu(patient.birthDate)} />
              <InfoRow icon="logo-whatsapp" label="WhatsApp" value={patient.phone || '—'} last />
            </Card>

            <SectionTitle>Мои клиники</SectionTitle>
            <Card style={{ paddingVertical: 0 }}>
              {clinics.map((c, i) => (
                <InfoRow key={c.id} icon="business-outline" label={c.name} value="" last={i === clinics.length - 1} />
              ))}
            </Card>
            <Text style={st.note}>Записи и медицинские данные каждой клиники хранятся раздельно</Text>
          </>
        ) : null}
      </ClinicGate>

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
  role: { fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  note: { fontSize: 13, color: colors.textMuted, marginTop: spacing.sm, paddingHorizontal: 4 },
});
