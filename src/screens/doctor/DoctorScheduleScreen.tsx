import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { getDoctorSchedule } from '../../core';
import { useApp } from '../../context/AppContext';
import { AppointmentCard } from '../../components/AppointmentCard';
import { Avatar, ClinicGate, ClinicSwitcher, DateStrip, EmptyView, ErrorView, LoadingView, Screen } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { DoctorStackParamList } from '../../navigation/types';
import { colors, radii, spacing } from '../../theme';
import { buildDaysRange, getTodayYmd } from '../../utils/format';

type Nav = NativeStackNavigationProp<DoctorStackParamList>;

export function DoctorScheduleScreen() {
  const navigation = useNavigation<Nav>();
  const { session, selectedClinic } = useApp();
  const clinicId = selectedClinic?.id;
  const days = useMemo(() => buildDaysRange(-3, 17), []);
  const [date, setDate] = useState(getTodayYmd());

  const q = useQuery(session && clinicId ? `schedule:${clinicId}:${date}` : null, () =>
    getDoctorSchedule(session!.userId, clinicId!, date),
  );
  const items = q.data ?? [];
  const waiting = items.filter((a) => a.status === 'planned').length;
  const label = days.find((d) => d.ymd === date)?.labelFull ?? '';

  return (
    <Screen
      subtitle="Добрый день,"
      title={session?.name ?? 'Врач'}
      right={<Avatar name={session?.name ?? ''} />}
      refreshing={q.loading && items.length > 0}
      onRefresh={q.reload}
    >
      <ClinicGate>
        <ClinicSwitcher />
        <View style={{ height: spacing.lg }} />
        <DateStrip days={days} value={date} onChange={setDate} />

        <View style={st.summary}>
          <Text style={st.summaryDate}>{label}</Text>
          <View style={st.stats}>
            <Stat value={items.length} label="всего" />
            <Stat value={waiting} label="ожидают" accent />
          </View>
        </View>

        {q.loading && !q.data ? (
          <LoadingView message="Загружаем расписание…" />
        ) : q.error ? (
          <ErrorView message={q.error} onRetry={q.reload} />
        ) : !items.length ? (
          <EmptyView icon="cafe-outline" title="Нет приёмов" text="На этот день в выбранной клинике записей нет" />
        ) : (
          items.map((a) => (
            <AppointmentCard
              key={a.id}
              appointment={a}
              subtitle={a.patientName}
              onPress={() => navigation.navigate('DoctorPatientCard', { appointment: a })}
            >
              {a.confirmed && a.status === 'planned' ? (
                <View style={st.confirmedRow}>
                  <Ionicons name="checkmark-circle-outline" size={15} color={colors.success} />
                  <Text style={st.confirmedText}>Пациент подтвердил визит</Text>
                </View>
              ) : null}
              {a.complaints ? (
                <View style={st.complaints}>
                  <Ionicons name="chatbox-ellipses-outline" size={15} color={colors.warning} />
                  <Text style={st.complaintsText} numberOfLines={1}>{a.complaints}</Text>
                </View>
              ) : null}
            </AppointmentCard>
          ))
        )}
      </ClinicGate>
    </Screen>
  );
}

function Stat({ value, label, accent }: { value: number; label: string; accent?: boolean }) {
  return (
    <View style={[st.stat, accent && { backgroundColor: colors.primarySoft }]}>
      <Text style={[st.statValue, accent && { color: colors.primary }]}>{value}</Text>
      <Text style={st.statLabel}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: spacing.xl, marginBottom: spacing.md },
  summaryDate: { fontSize: 18, fontWeight: '700', color: colors.text, flex: 1 },
  stats: { flexDirection: 'row', gap: 6 },
  stat: { flexDirection: 'row', alignItems: 'baseline', gap: 4, backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radii.pill },
  statValue: { fontSize: 15, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: 12, color: colors.textSecondary },
  confirmedRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, marginTop: spacing.sm, backgroundColor: colors.successSoft, borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 5 },
  confirmedText: { fontSize: 12, fontWeight: '700', color: colors.success },
  complaints: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm, backgroundColor: colors.warningSoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  complaintsText: { flex: 1, fontSize: 13, color: colors.warning, fontWeight: '600' },
});
