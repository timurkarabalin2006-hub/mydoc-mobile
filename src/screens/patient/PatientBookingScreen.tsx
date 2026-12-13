import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Doctor, Service, createAppointment, getDoctors, getServices, getSlots, patientIdFor } from '../../core';
import { useApp } from '../../context/AppContext';
import {
  Avatar, Button, Card, Chip, ClinicGate, ClinicSwitcher, DateStrip, EmptyView, ErrorView, Input, LoadingView, Screen, SectionTitle,
} from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { PatientTabParamList } from '../../navigation/types';
import { colors, radii, shadow, spacing } from '../../theme';
import { buildDaysRange, formatDateRu, formatPriceKzt, getErrorMessage, getTodayYmd } from '../../utils/format';

type Nav = BottomTabNavigationProp<PatientTabParamList, 'PatientBooking'>;
type Route = RouteProp<PatientTabParamList, 'PatientBooking'>;

interface Selection {
  clinicId?: string;
  service: Service | null;
  doctor: Doctor | null;
  time: string | null;
}
const EMPTY: Selection = { service: null, doctor: null, time: null };

export function PatientBookingScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { session, selectedClinic } = useApp();
  const clinicId = selectedClinic?.id;
  const days = useMemo(() => buildDaysRange(0, 14), []);

  // Выбор привязан к клинике: при смене клиники он сразу недействителен, без лишних запросов
  const [sel, setSel] = useState<Selection>(EMPTY);
  const [date, setDate] = useState(getTodayYmd());
  const [complaints, setComplaints] = useState('');
  const [saving, setSaving] = useState(false);
  const current = sel.clinicId === clinicId ? sel : EMPTY;
  const { service, doctor, time } = current;

  const services = useQuery(clinicId ? `services:${clinicId}` : null, () => getServices(clinicId!));
  const doctors = useQuery(clinicId && service ? `doctors:${clinicId}:${service.id}` : null, () =>
    getDoctors(clinicId!, service!.id),
  );
  const slots = useQuery(
    clinicId && service && doctor ? `slots:${clinicId}:${service.id}:${doctor.id}:${date}` : null,
    () => getSlots(clinicId!, doctor!.id, date, service!.id),
  );

  const lastPresetId = useRef<number | null>(null);
  useEffect(() => {
    const p = route.params;
    if (!p?.presetId || p.presetId === lastPresetId.current || !services.data || !clinicId) return;
    lastPresetId.current = p.presetId;
    if (p.presetComplaint) setComplaints(p.presetComplaint);
    if (p.presetKeyword) {
      const kw = p.presetKeyword.toLowerCase();
      const matched = services.data.find((s) => s.name.toLowerCase().includes(kw));
      if (matched) setSel({ clinicId, service: matched, doctor: null, time: null });
    }
  }, [route.params, services.data, clinicId]);

  useEffect(() => {
    if (clinicId && service && !doctor && doctors.data?.length === 1) {
      const onlyDoctor = doctors.data[0];
      setSel((prev) =>
        prev.clinicId === clinicId && prev.service?.id === service.id && !prev.doctor
          ? { ...prev, doctor: onlyDoctor, time: null }
          : prev,
      );
    }
  }, [clinicId, service, doctor, doctors.data]);

  const pickService = (s: Service) => setSel({ clinicId, service: s, doctor: null, time: null });
  const pickDoctor = (d: Doctor) => setSel({ ...current, clinicId, doctor: d, time: null });
  const pickTime = (t: string) => setSel({ ...current, clinicId, time: t });
  const pickDate = (d: string) => {
    setDate(d);
    setSel({ ...current, clinicId, time: null });
  };

  const submit = async () => {
    if (!session || !clinicId || !service || !doctor || !time || saving) return;
    setSaving(true);
    try {
      await createAppointment({
        clinicId,
        doctorId: doctor.id,
        serviceId: service.id,
        patientId: patientIdFor(session, clinicId),
        date,
        time,
        complaints,
      });
      setSel(EMPTY);
      setComplaints('');
      Alert.alert('Вы записаны', `${doctor.name}\n${service.name}\n${formatDateRu(date)} в ${time}`, [
        { text: 'Мои визиты', onPress: () => navigation.navigate('PatientAppointments') },
      ]);
    } catch (e) {
      Alert.alert('Не удалось записаться', getErrorMessage(e));
      void slots.reload();
    } finally {
      setSaving(false);
    }
  };

  const ready = !!(service && doctor && time);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        title="Запись к врачу"
        footer={
          service ? (
            <View style={st.footer}>
              <View style={{ flex: 1 }}>
                <Text style={st.footerPrice}>{formatPriceKzt(service.price)}</Text>
                <Text style={st.footerSub} numberOfLines={1}>
                  {time ? `${formatDateRu(date)}, ${time}` : doctor ? 'Выберите время' : 'Выберите врача'}
                </Text>
              </View>
              <Button title="Записаться" onPress={submit} loading={saving} disabled={!ready} style={{ paddingHorizontal: 24 }} />
            </View>
          ) : null
        }
      >
        <ClinicGate>
          <ClinicSwitcher />

          <Step n={1} title="Услуга" done={!!service} />
          {services.loading && !services.data ? (
            <LoadingView />
          ) : services.error ? (
            <ErrorView message={services.error} onRetry={services.reload} />
          ) : !services.data?.length ? (
            <EmptyView icon="medkit-outline" title="Нет услуг для онлайн-записи" text="В этой клинике пока нельзя записаться через приложение" />
          ) : (
            <View style={{ gap: 8 }}>
              {services.data.map((sv) => {
                const active = sv.id === service?.id;
                return (
                  <Pressable
                    key={sv.id}
                    onPress={() => pickService(sv)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    accessibilityLabel={`${sv.name}, ${formatPriceKzt(sv.price)}`}
                    style={[st.option, active && st.optionActive]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={st.optionTitle}>{sv.name}</Text>
                      <Text style={st.optionSub}>{sv.durationMin} мин</Text>
                    </View>
                    <Text style={st.price}>{formatPriceKzt(sv.price)}</Text>
                    <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={22} color={active ? colors.primary : colors.textMuted} />
                  </Pressable>
                );
              })}
            </View>
          )}

          {service ? (
            <>
              <Step n={2} title="Врач" done={!!doctor} />
              {doctors.loading && !doctors.data ? (
                <LoadingView />
              ) : doctors.error ? (
                <ErrorView message={doctors.error} onRetry={doctors.reload} />
              ) : !doctors.data?.length ? (
                <EmptyView icon="person-outline" title="Нет врачей для этой услуги" />
              ) : (
                <View style={{ gap: 8 }}>
                  {doctors.data.map((d) => {
                    const active = d.id === doctor?.id;
                    return (
                      <Pressable
                        key={d.id}
                        onPress={() => pickDoctor(d)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        accessibilityLabel={`${d.name}, ${d.specialty}`}
                        style={[st.option, active && st.optionActive]}
                      >
                        <Avatar name={d.name} />
                        <View style={{ flex: 1 }}>
                          <Text style={st.optionTitle}>{d.name}</Text>
                          {d.specialty ? <Text style={st.optionSub}>{d.specialty}</Text> : null}
                        </View>
                        <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={22} color={active ? colors.primary : colors.textMuted} />
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </>
          ) : null}

          {doctor ? (
            <>
              <Step n={3} title="Дата и время" done={!!time} />
              <DateStrip days={days} value={date} onChange={pickDate} />
              <Card style={{ marginTop: spacing.md }}>
                {slots.loading && !slots.data ? (
                  <LoadingView message="Ищем свободное время…" />
                ) : slots.error ? (
                  <ErrorView message={slots.error} onRetry={slots.reload} />
                ) : !slots.data?.length ? (
                  <EmptyView icon="time-outline" title="Нет свободного времени" text="Выберите другой день" />
                ) : (
                  <View style={st.slots}>
                    {slots.data.map((t) => (
                      <Chip key={t} label={t} active={t === time} onPress={() => pickTime(t)} style={st.slot} />
                    ))}
                  </View>
                )}
              </Card>
            </>
          ) : null}

          {time ? (
            <>
              <Step n={4} title="Что беспокоит?" done={!!complaints.trim()} />
              <Input
                placeholder="Например: кашель около недели, температуры нет"
                value={complaints}
                onChangeText={setComplaints}
                multiline
                maxLength={500}
              />
              <Text style={st.note}>Необязательно. Врач увидит это до приёма и подготовится заранее.</Text>
            </>
          ) : null}
          <View style={{ height: 24 }} />
        </ClinicGate>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Step({ n, title, done }: { n: number; title: string; done: boolean }) {
  return (
    <View style={st.step}>
      <View style={[st.stepNum, done && { backgroundColor: colors.success }]}>
        {done ? <Ionicons name="checkmark" size={14} color={colors.white} /> : <Text style={st.stepNumText}>{n}</Text>}
      </View>
      <SectionTitle>{title}</SectionTitle>
    </View>
  );
}

const st = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xl - spacing.md },
  stepNumText: { color: colors.white, fontWeight: '800', fontSize: 13 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radii.md, padding: 14, minHeight: 64, borderWidth: 1.5, borderColor: 'transparent', ...shadow },
  optionActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  optionSub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  price: { fontSize: 15, fontWeight: '700', color: colors.text },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { minWidth: 76 },
  note: { fontSize: 13, color: colors.textMuted, marginTop: -4, paddingHorizontal: 4 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, paddingHorizontal: spacing.lg, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  footerPrice: { fontSize: 18, fontWeight: '800', color: colors.text },
  footerSub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
});
