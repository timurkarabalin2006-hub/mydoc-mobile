import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import {
  Protocol,
  confirmAppointment,
  getPatientAppointments,
  getPatientProtocols,
  getTreatmentDone,
  patientIdFor,
  toggleTreatmentDone,
} from '../../core';
import { useApp } from '../../context/AppContext';
import { Avatar, Card, ClinicGate, ClinicSwitcher, ErrorView, IconCircle, LoadingView, Screen, SectionTitle } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { PatientTabParamList } from '../../navigation/types';
import { colors, radii, shadow, spacing } from '../../theme';
import { formatDateRu, formatTimeFromIso, getErrorMessage } from '../../utils/format';

type Nav = BottomTabNavigationProp<PatientTabParamList>;

const SYMPTOMS = [
  { label: 'Температура / кашель', presetKeyword: 'терапевт', presetComplaint: 'Температура, кашель, слабость' },
  { label: 'Сердце / давление', presetKeyword: 'кардиолог', presetComplaint: 'Повышенное давление, учащённое сердцебиение' },
  { label: 'УЗИ / проверка', presetKeyword: 'узи', presetComplaint: 'Плановое УЗИ-обследование' },
  { label: 'Нужна справка', presetKeyword: 'терапевт', presetComplaint: 'Нужна медицинская справка' },
];

function extractRecommendationItems(protocol: Protocol | null): string[] {
  if (!protocol) return [];
  const entry = protocol.values.find((v) => {
    const l = v.label.toLowerCase();
    return (l.includes('назначен') || l.includes('рекоменд')) && v.value.trim();
  });
  if (!entry) return [];
  const raw = entry.value.trim();
  let items = raw.split(/\n+|;\s*/).map((s) => s.trim()).filter(Boolean);
  if (items.length === 1 && items[0].length > 80 && items[0].includes('. ')) {
    items = items[0].split(/\.\s+/).map((s) => s.replace(/\.$/, '').trim()).filter(Boolean);
  }
  return items.slice(0, 6);
}

export function PatientClinicsScreen() {
  const navigation = useNavigation<Nav>();
  const { session, clinics, selectedClinic, selectClinic } = useApp();
  const clinicId = selectedClinic?.id;
  const q = useQuery(session && clinicId ? `home:${clinicId}` : null, async () => {
    const pid = patientIdFor(session!, clinicId);
    const list = await getPatientAppointments(pid, clinicId!);
    const next = list.find((a) => a.status === 'planned') ?? null;
    const protocols = await getPatientProtocols(pid, clinicId!).catch(() => [] as Protocol[]);
    const latestRecProtocol = protocols.find((p) => extractRecommendationItems(p).length > 0) ?? null;
    const doneKeys = latestRecProtocol ? await getTreatmentDone(latestRecProtocol.id) : [];
    return { next, latestRecProtocol, doneKeys };
  });

  const next = q.data?.next ?? null;
  const latestRecProtocol = q.data?.latestRecProtocol ?? null;
  const planItems = extractRecommendationItems(latestRecProtocol);

  const [confirming, setConfirming] = useState(false);
  const [doneKeysOverride, setDoneKeysOverride] = useState<string[] | null>(null);

  useEffect(() => {
    setDoneKeysOverride(null);
  }, [latestRecProtocol?.id]);

  const doneKeys = doneKeysOverride ?? q.data?.doneKeys ?? [];
  const doneCount = planItems.filter((item, idx) => doneKeys.includes(`${idx}:${item}`)).length;

  const handleConfirmNext = async () => {
    if (!next || confirming) return;
    setConfirming(true);
    try {
      await confirmAppointment(next.id);
      await q.reload();
    } catch (e) {
      Alert.alert('Не удалось подтвердить', getErrorMessage(e));
    } finally {
      setConfirming(false);
    }
  };

  const handleToggleItem = async (itemKey: string) => {
    if (!latestRecProtocol) return;
    const optimistic = doneKeys.includes(itemKey)
      ? doneKeys.filter((k) => k !== itemKey)
      : [...doneKeys, itemKey];
    setDoneKeysOverride(optimistic);
    try {
      const updated = await toggleTreatmentDone(latestRecProtocol.id, itemKey);
      setDoneKeysOverride(updated);
    } catch {
      setDoneKeysOverride(null);
    }
  };

  return (
    <Screen
      subtitle="Здравствуйте,"
      title={session?.name ?? 'Пациент'}
      right={<Avatar name={session?.name ?? ''} />}
      refreshing={q.loading && !!q.data}
      onRefresh={q.reload}
    >
      <ClinicGate>
        <ClinicSwitcher />

        <SectionTitle action="Все визиты" onAction={() => navigation.navigate('PatientAppointments')}>Ближайший приём</SectionTitle>
        {q.loading && !q.data ? (
          <Card><LoadingView /></Card>
        ) : q.error ? (
          <Card><ErrorView message={q.error} onRetry={q.reload} /></Card>
        ) : next ? (
          <Pressable
            onPress={() => navigation.navigate('PatientAppointments')}
            accessibilityRole="button"
            accessibilityLabel={`Ближайший приём: ${next.doctorName}, ${formatDateRu(next.startsAt)} в ${formatTimeFromIso(next.startsAt)}`}
            style={({ pressed }) => [st.next, pressed && { opacity: 0.94 }]}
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
            <View style={st.confirmRow}>
              {next.confirmed ? (
                <View style={st.confirmedPill}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                  <Text style={st.confirmedText}>Визит подтверждён</Text>
                </View>
              ) : (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    void handleConfirmNext();
                  }}
                  disabled={confirming}
                  accessibilityRole="button"
                  accessibilityLabel="Подтвердить, что приду на приём"
                  style={({ pressed }) => [st.confirmBtn, pressed && { opacity: 0.85 }]}
                >
                  <Ionicons name="checkmark-circle-outline" size={17} color={colors.primary} />
                  <Text style={st.confirmBtnText}>{confirming ? 'Подтверждаем…' : 'Подтвердить, что приду'}</Text>
                </Pressable>
              )}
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

        <SectionTitle>Что беспокоит?</SectionTitle>
        <View style={st.symptomsWrap}>
          {SYMPTOMS.map((item) => (
            <Pressable
              key={item.label}
              onPress={() =>
                navigation.navigate('PatientBooking', {
                  presetKeyword: item.presetKeyword,
                  presetComplaint: item.presetComplaint,
                  presetId: Date.now(),
                })
              }
              accessibilityRole="button"
              accessibilityLabel={`Быстрая запись: ${item.label}`}
              style={({ pressed }) => [st.symptomChip, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="sparkles-outline" size={15} color={colors.primary} />
              <Text style={st.symptomText}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        {latestRecProtocol && planItems.length > 0 ? (
          <>
            <SectionTitle action="Протокол" onAction={() => navigation.navigate('PatientProtocols')}>План лечения</SectionTitle>
            <Card>
              <View style={st.planHead}>
                <View style={{ flex: 1 }}>
                  <Text style={st.planProgress}>Выполнено сегодня: {doneCount} из {planItems.length}</Text>
                  <Text style={st.planSub}>
                    По назначению врача ({latestRecProtocol.doctorName || latestRecProtocol.title})
                  </Text>
                </View>
                <IconCircle name="medkit-outline" size={40} bg={colors.successSoft} color={colors.success} />
              </View>
              <View style={st.planList}>
                {planItems.map((item, idx) => {
                  const key = `${idx}:${item}`;
                  const checked = doneKeys.includes(key);
                  return (
                    <Pressable
                      key={key}
                      onPress={() => void handleToggleItem(key)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      accessibilityLabel={item}
                      style={[st.planRow, idx < planItems.length - 1 && st.divider]}
                    >
                      <Ionicons
                        name={checked ? 'checkbox' : 'square-outline'}
                        size={22}
                        color={checked ? colors.success : colors.textMuted}
                      />
                      <Text style={[st.planItemText, checked && st.planItemDone]}>{item}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
          </>
        ) : null}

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
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [st.action, primary && { backgroundColor: colors.primary }, pressed && { opacity: 0.85 }]}
    >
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
  nextBottom: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.lg },
  nextPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(11,18,32,0.22)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.sm },
  nextPillText: { color: colors.white, fontWeight: '600', fontSize: 14 },
  confirmRow: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.24)' },
  confirmBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: radii.md, backgroundColor: colors.white },
  confirmBtnText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  confirmedPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, backgroundColor: colors.successSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill },
  confirmedText: { fontSize: 13, fontWeight: '700', color: colors.success },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  emptyText: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10, marginTop: spacing.lg },
  action: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.md, paddingVertical: 16, alignItems: 'center', gap: 8, ...shadow },
  actionText: { fontSize: 13, fontWeight: '700', color: colors.text },
  symptomsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  symptomChip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primaryBorder },
  symptomText: { fontSize: 13, fontWeight: '600', color: colors.text },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.sm },
  planProgress: { fontSize: 15, fontWeight: '800', color: colors.text },
  planSub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  planList: { marginTop: spacing.xs },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, minHeight: 44 },
  planItemText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 20 },
  planItemDone: { textDecorationLine: 'line-through', color: colors.textMuted },
  clinic: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  clinicName: { fontSize: 15, fontWeight: '700', color: colors.text },
  clinicAddr: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
});
