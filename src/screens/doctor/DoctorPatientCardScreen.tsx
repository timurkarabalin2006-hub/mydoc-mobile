import React from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { getPatient, getPatientAppointments, getPatientProtocols } from '../../core';
import { AppointmentCard } from '../../components/AppointmentCard';
import { ProtocolCard } from '../../components/ProtocolCard';
import { Avatar, Button, Card, EmptyView, ErrorView, InfoRow, LoadingView, SectionTitle, StatusBadge } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { DoctorStackParamList } from '../../navigation/types';
import { colors, radii, spacing } from '../../theme';
import { formatBirthDateRu, formatDateRu, formatTimeFromIso } from '../../utils/format';

type Props = NativeStackScreenProps<DoctorStackParamList, 'DoctorPatientCard'>;

export function DoctorPatientCardScreen({ route, navigation }: Props) {
  const { appointment } = route.params;
  const insets = useSafeAreaInsets();

  // Запросы идут по очереди: у API ограничение на частоту
  const q = useQuery(`card:${appointment.id}`, async () => {
    const patient = await getPatient(appointment.patientId);
    const history = await getPatientAppointments(appointment.patientId, appointment.clinicId);
    const protocols = await getPatientProtocols(appointment.patientId, appointment.clinicId);
    return { patient, history: history.filter((a) => a.id !== appointment.id).reverse(), protocols };
  });
  const patient = q.data?.patient;
  const thisProtocol = q.data?.protocols.find((p) => p.appointmentId === appointment.id);
  const phone = (patient?.phone ?? '').replace(/[^\d+]/g, '');

  const open = (url: string) => Linking.openURL(url).catch(() => Alert.alert('Не удалось открыть приложение'));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={st.content}>
        <Card>
          <View style={st.hero}>
            <Avatar name={patient?.fullName ?? appointment.patientName} size={64} />
            <View style={{ flex: 1 }}>
              <Text style={st.name}>{patient?.fullName ?? appointment.patientName}</Text>
              <Text style={st.sub}>{patient?.phone || 'Телефон загружается…'}</Text>
            </View>
          </View>
          {phone ? (
            <View style={st.contacts}>
              <Contact icon="call-outline" label="Позвонить" onPress={() => open(`tel:${phone}`)} />
              <Contact icon="logo-whatsapp" label="WhatsApp" onPress={() => open(`https://wa.me/${phone.replace(/\D/g, '')}`)} />
            </View>
          ) : null}
        </Card>

        <SectionTitle>Текущий приём</SectionTitle>
        <Card>
          <View style={st.apptTop}>
            <Text style={st.apptTime}>
              {formatDateRu(appointment.startsAt)}, {formatTimeFromIso(appointment.startsAt)}
            </Text>
            <StatusBadge status={appointment.status} />
          </View>
          <Text style={st.apptService}>{appointment.serviceName}</Text>
          {appointment.complaints ? (
            <View style={st.complaints}>
              <Text style={st.complaintsLabel}>Жалобы со слов пациента (указаны при записи)</Text>
              <Text style={st.complaintsText}>{appointment.complaints}</Text>
            </View>
          ) : null}
          {thisProtocol ? (
            <View style={st.saved}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Text style={st.savedText}>Протокол «{thisProtocol.title}» сохранён</Text>
            </View>
          ) : null}
        </Card>

        {q.loading && !q.data ? (
          <LoadingView message="Загружаем медкарту…" />
        ) : q.error ? (
          <ErrorView message={q.error} onRetry={q.reload} />
        ) : q.data && patient ? (
          <>
            <SectionTitle>Данные пациента</SectionTitle>
            <Card style={{ paddingVertical: 0 }}>
              <InfoRow icon="card-outline" label="ИИН" value={patient.iin || '—'} />
              <InfoRow icon="gift-outline" label="Дата рождения" value={formatBirthDateRu(patient.birthDate)} last />
            </Card>

            <SectionTitle>{`Протоколы${q.data.protocols.length ? ` · ${q.data.protocols.length}` : ''}`}</SectionTitle>
            {q.data.protocols.length ? (
              q.data.protocols.map((p) => <ProtocolCard key={p.id} protocol={p} />)
            ) : (
              <Card><EmptyView icon="document-text-outline" title="Протоколов пока нет" /></Card>
            )}

            <SectionTitle>История обращений</SectionTitle>
            {q.data.history.length ? (
              q.data.history.map((a) => <AppointmentCard key={a.id} appointment={a} />)
            ) : (
              <Card><EmptyView icon="time-outline" title="Других визитов в эту клинику нет" /></Card>
            )}
          </>
        ) : null}
      </ScrollView>

      <View style={[st.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          title={thisProtocol ? 'Изменить протокол' : 'Заполнить протокол'}
          icon="create-outline"
          onPress={() => navigation.navigate('DoctorProtocolForm', { appointment })}
        />
      </View>
    </View>
  );
}

function Contact({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [st.contact, pressed && { opacity: 0.8 }]}>
      <Ionicons name={icon} size={18} color={colors.primary} />
      <Text style={st.contactText}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 40 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { fontSize: 19, fontWeight: '800', color: colors.text },
  sub: { fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  contacts: { flexDirection: 'row', gap: 8, marginTop: spacing.lg },
  contact: { flex: 1, height: 44, borderRadius: radii.md, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  contactText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  apptTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  apptTime: { fontSize: 16, fontWeight: '800', color: colors.text },
  apptService: { fontSize: 15, color: colors.textSecondary, marginTop: 6 },
  complaints: { marginTop: spacing.md, backgroundColor: colors.warningSoft, borderRadius: 10, padding: 12, gap: 4 },
  complaintsLabel: { fontSize: 12, fontWeight: '700', color: colors.warning },
  complaintsText: { fontSize: 15, color: colors.text, lineHeight: 21 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.md, backgroundColor: colors.successSoft, borderRadius: 10, padding: 10 },
  savedText: { color: colors.success, fontWeight: '600', fontSize: 14, flex: 1 },
  footer: { paddingHorizontal: spacing.lg, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
