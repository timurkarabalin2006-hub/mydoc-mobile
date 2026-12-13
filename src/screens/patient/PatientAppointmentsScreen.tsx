import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Appointment, cancelAppointment, confirmAppointment, getPatientAppointments, patientIdFor } from '../../core';
import { useApp } from '../../context/AppContext';
import { AppointmentCard } from '../../components/AppointmentCard';
import { Button, ClinicGate, ClinicSwitcher, EmptyView, ErrorView, LoadingView, Screen, Segmented } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { PatientTabParamList } from '../../navigation/types';
import { colors, radii, spacing } from '../../theme';
import { formatDateRu, formatTimeFromIso, getErrorMessage } from '../../utils/format';

type Nav = BottomTabNavigationProp<PatientTabParamList>;

export function PatientAppointmentsScreen() {
  const navigation = useNavigation<Nav>();
  const { session, selectedClinic } = useApp();
  const clinicId = selectedClinic?.id;
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const q = useQuery(session && clinicId ? `appointments:${clinicId}` : null, () =>
    getPatientAppointments(patientIdFor(session!, clinicId), clinicId!),
  );
  const items = q.data ?? [];
  // Ядро помечает прошедшие по времени приёмы как завершённые
  const upcoming = items.filter((a) => a.status === 'planned');
  const past = items.filter((a) => a.status !== 'planned').reverse();
  const list = tab === 'upcoming' ? upcoming : past;

  const confirmVisit = async (a: Appointment) => {
    if (confirming || cancelling) return;
    setConfirming(a.id);
    try {
      await confirmAppointment(a.id);
      await q.reload();
    } catch (e) {
      Alert.alert('Не удалось подтвердить', getErrorMessage(e));
    } finally {
      setConfirming(null);
    }
  };

  const askCancel = (a: Appointment) => {
    Alert.alert('Отменить запись?', `${a.serviceName}\n${formatDateRu(a.startsAt)} в ${formatTimeFromIso(a.startsAt)}`, [
      { text: 'Нет', style: 'cancel' },
      {
        text: 'Отменить запись',
        style: 'destructive',
        onPress: async () => {
          setCancelling(a.id);
          try {
            await cancelAppointment(a.id, a.clinicId);
            await q.reload();
          } catch (e) {
            Alert.alert('Не удалось отменить', getErrorMessage(e));
          } finally {
            setCancelling(null);
          }
        },
      },
    ]);
  };

  return (
    <Screen title="Мои визиты" refreshing={q.loading && items.length > 0} onRefresh={q.reload}>
      <ClinicGate>
        <ClinicSwitcher />
        <View style={{ height: spacing.lg }} />
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'upcoming', label: `Предстоящие${upcoming.length ? ` · ${upcoming.length}` : ''}` },
            { value: 'past', label: `Прошедшие${past.length ? ` · ${past.length}` : ''}` },
          ]}
        />
        <View style={{ height: spacing.lg }} />

        {q.loading && !q.data ? (
          <LoadingView />
        ) : q.error ? (
          <ErrorView message={q.error} onRetry={q.reload} />
        ) : !list.length ? (
          tab === 'upcoming' ? (
            <EmptyView
              icon="calendar-clear-outline"
              title="Нет предстоящих записей"
              text="Здесь появятся ваши визиты в эту клинику"
              action="Записаться"
              onAction={() => navigation.navigate('PatientBooking')}
            />
          ) : (
            <EmptyView icon="time-outline" title="Прошедших визитов нет" />
          )
        ) : (
          list.map((a) => (
            <AppointmentCard key={a.id} appointment={a}>
              {a.complaints ? (
                <View style={st.complaints}>
                  <Ionicons name="chatbox-ellipses-outline" size={16} color={colors.textSecondary} />
                  <Text style={st.complaintsText} numberOfLines={2}>{a.complaints}</Text>
                </View>
              ) : null}
              {a.status === 'planned' ? (
                <View style={{ marginTop: spacing.md, gap: 8 }}>
                  {a.confirmed ? (
                    <View style={st.confirmedPill}>
                      <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                      <Text style={st.confirmedText}>Визит подтверждён</Text>
                    </View>
                  ) : (
                    <Button
                      title="Подтвердить визит"
                      variant="secondary"
                      icon="checkmark-circle-outline"
                      loading={confirming === a.id}
                      disabled={!!confirming || !!cancelling}
                      onPress={() => void confirmVisit(a)}
                      style={{ height: 44 }}
                    />
                  )}
                  <Button
                    title="Отменить запись"
                    variant="danger"
                    icon="close-circle-outline"
                    loading={cancelling === a.id}
                    disabled={!!cancelling || !!confirming}
                    onPress={() => askCancel(a)}
                    style={{ height: 44 }}
                  />
                </View>
              ) : a.status === 'done' ? (
                <Button
                  title="Протокол приёма"
                  variant="secondary"
                  icon="document-text-outline"
                  onPress={() => navigation.navigate('PatientProtocols')}
                  style={{ marginTop: spacing.md, height: 44 }}
                />
              ) : null}
            </AppointmentCard>
          ))
        )}
      </ClinicGate>
    </Screen>
  );
}

const st = StyleSheet.create({
  complaints: { flexDirection: 'row', gap: 8, marginTop: spacing.md, backgroundColor: colors.surfaceAlt, borderRadius: 10, padding: 10 },
  complaintsText: { flex: 1, fontSize: 13, color: colors.textSecondary, lineHeight: 18 },
  confirmedPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, backgroundColor: colors.successSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill },
  confirmedText: { fontSize: 13, fontWeight: '700', color: colors.success },
});
