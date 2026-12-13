import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { getPatientAppointments, patientIdFor } from '../../core';
import { useApp } from '../../context/AppContext';
import { Avatar, Card, ClinicGate, ClinicSwitcher, ErrorView, IconCircle, LoadingView, Screen, SectionTitle } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { PatientTabParamList } from '../../navigation/types';
import { colors, radii, spacing } from '../../theme';
import { formatDateRu, formatTimeFromIso } from '../../utils/format';

type Nav = BottomTabNavigationProp<PatientTabParamList>;

export function PatientClinicsScreen() {
  const navigation = useNavigation<Nav>();
  const { session, clinics, selectedClinic, selectClinic } = useApp();
  const clinicId = selectedClinic?.id;
  const q = useQuery(session && clinicId ? `home:${clinicId}` : null, async () => {
    const list = await getPatientAppointments(patientIdFor(session!, clinicId), clinicId!);
    return list.find((a) => a.status === 'planned') ?? null;
  });
  const next = q.data;

  return (
    <Screen
      subtitle="Здравствуйте,"
      title={session?.name ?? 'Пациент'}
      right={<Avatar name={session?.name ?? ''} />}
      refreshing={q.loading && !!next}
      onRefresh={q.reload}
    >
      <ClinicGate>
        <ClinicSwitcher />

        <SectionTitle action="Все визиты" onAction={() => navigation.navigate('PatientAppointments')}>Ближайший приём</SectionTitle>
        {q.loading && !next ? (
          <Card><LoadingView /></Card>
        ) : q.error ? (
          <Card><ErrorView message={q.error} onRetry={q.reload} /></Card>
        ) : next ? (
          <Pressable
            onPress={() => navigation.navigate('PatientAppointments')}
            accessibilityRole="button"
            accessibilityLabel={`Ближайший приём: ${next.doctorName}, ${formatDateRu(next.startsAt)} в ${formatTimeFromIso(next.startsAt)}`}
            style={({ pressed }) => [st.next, pressed && { opacity: 0.9 }]}
          >
            <View style={st.nextTop}>
              <Avatar name={next.doctorName} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={st.nextDoctor}>{next.doctorName}</Text>
                <Text style={st.nextService}>{next.serviceName}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.white} />
            </View>
            <View style={st.nextBottom}>
              <View style={st.nextPill}>
                <Ionicons name="calendar-outline" size={16} color={colors.white} />
                <Text style={st.nextPillText}>{formatDateRu(next.startsAt)}</Text>
              </View>
              <View style={st.nextPill}>
                <Ionicons name="time-outline" size={16} color={colors.white} />
                <Text style={st.nextPillText}>{formatTimeFromIso(next.startsAt)}</Text>
              </View>
            </View>
          </Pressable>
        ) : (
          <Card style={st.empty} onPress={() => navigation.navigate('PatientBooking')}>
            <IconCircle name="calendar-clear-outline" />
            <View style={{ flex: 1 }}>
              <Text style={st.emptyTitle}>Нет предстоящих записей</Text>
              <Text style={st.emptyText}>Запишитесь к врачу за пару минут</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        )}

        <View style={st.actions}>
          <Action icon="add-circle" label="Записаться" onPress={() => navigation.navigate('PatientBooking')} primary />
          <Action icon="calendar" label="Мои визиты" onPress={() => navigation.navigate('PatientAppointments')} />
          <Action icon="document-text" label="Протоколы" onPress={() => navigation.navigate('PatientProtocols')} />
        </View>

        <SectionTitle>Мои клиники</SectionTitle>
        <Card style={{ paddingVertical: 4 }}>
          {clinics.map((c, i) => {
            const active = c.id === selectedClinic?.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => selectClinic(c)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[st.clinic, i < clinics.length - 1 && st.divider]}
              >
                <IconCircle name="business-outline" bg={active ? colors.primarySoft : colors.surfaceAlt} color={active ? colors.primary : colors.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={st.clinicName}>{c.name}</Text>
                  {c.address ? <Text style={st.clinicAddr}>{c.address}</Text> : null}
                </View>
                {active ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
              </Pressable>
            );
          })}
        </Card>
      </ClinicGate>
    </Screen>
  );
}

function Action({ icon, label, onPress, primary }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.action, primary && { backgroundColor: colors.primary }, pressed && { opacity: 0.85 }]}>
      <Ionicons name={icon} size={24} color={primary ? colors.white : colors.primary} />
      <Text style={[st.actionText, primary && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  next: { backgroundColor: colors.primary, borderRadius: radii.lg, padding: spacing.lg },
  nextTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nextDoctor: { fontSize: 17, fontWeight: '700', color: colors.white },
  nextService: { fontSize: 14, color: 'rgba(255,255,255,0.92)', marginTop: 2 },
  nextBottom: { flexDirection: 'row', gap: 8, marginTop: spacing.lg },
  nextPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.sm },
  nextPillText: { color: colors.white, fontWeight: '600', fontSize: 14 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  emptyText: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10, marginTop: spacing.lg },
  action: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.md, paddingVertical: 16, alignItems: 'center', gap: 8 },
  actionText: { fontSize: 13, fontWeight: '700', color: colors.text },
  clinic: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  clinicName: { fontSize: 15, fontWeight: '700', color: colors.text },
  clinicAddr: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
});
