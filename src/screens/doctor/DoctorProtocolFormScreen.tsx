import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { TemplatePreset, getPatientProtocols, getTemplates, saveProtocol } from '../../core';
import { Avatar, Button, Card, Chip, ErrorView, Input, LoadingView, SectionTitle } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';
import { DoctorStackParamList } from '../../navigation/types';
import { colors, radii, spacing } from '../../theme';
import { formatDateRu, formatTimeFromIso, getErrorMessage } from '../../utils/format';

type Props = NativeStackScreenProps<DoctorStackParamList, 'DoctorProtocolForm'>;

export function DoctorProtocolFormScreen({ route, navigation }: Props) {
  const { appointment } = route.params;
  const insets = useSafeAreaInsets();
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const q = useQuery(`form:${appointment.id}`, async () => {
    const templates = await getTemplates(appointment.clinicId);
    const existing = (await getPatientProtocols(appointment.patientId, appointment.clinicId)).find(
      (p) => p.appointmentId === appointment.id,
    );
    return { templates, existing };
  });
  const templates = q.data?.templates ?? [];
  const template = templates.find((t) => t.id === templateId);

  // Первичное заполнение: сохранённый протокол или жалобы, которые пациент указал при записи
  const initialized = useRef(false);
  useEffect(() => {
    if (!q.data || initialized.current) return;
    initialized.current = true;
    const { existing } = q.data;
    const tpl = (existing && q.data.templates.find((t) => t.title === existing.title)) || q.data.templates[0];
    if (!tpl) return;
    setTemplateId(tpl.id);
    const next: Record<string, string> = {};
    if (existing) {
      tpl.fields.forEach((f) => {
        const v = existing.values.find((x) => x.label === f.label);
        if (v) next[f.key] = v.value;
      });
    } else if (appointment.complaints && tpl.fields.some((f) => f.key === 'complaints')) {
      next.complaints = appointment.complaints;
    }
    setValues(next);
  }, [q.data, appointment.complaints]);

  const hasText = Object.values(values).some((v) => v.trim());

  const pickTemplate = (id: string) => {
    if (id === templateId) return;
    const apply = () => {
      setTemplateId(id);
      setValues({});
      setMissing([]);
    };
    if (!hasText) return apply();
    Alert.alert('Сменить шаблон?', 'Введённый текст будет очищен', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Сменить', style: 'destructive', onPress: apply },
    ]);
  };

  const applyPreset = (preset: TemplatePreset) => {
    const apply = () => {
      setValues((v) => ({ ...v, ...preset.values }));
      setMissing([]);
    };
    if (!hasText) return apply();
    Alert.alert(`Заполнить по шаблону «${preset.label}»?`, 'Заполненные поля будут заменены', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Заполнить', onPress: apply },
    ]);
  };

  const save = async () => {
    if (!template || saving) return;
    const empty = template.fields.filter((f) => f.required && !values[f.key]?.trim()).map((f) => f.key);
    setMissing(empty);
    if (empty.length) {
      Alert.alert('Заполните обязательные поля', 'Они подсвечены красным');
      return;
    }
    setSaving(true);
    try {
      await saveProtocol({ appointmentId: appointment.id, templateId: template.id, values });
      Alert.alert('Протокол сохранён', 'Пациент увидит его в разделе «Протоколы»', [
        { text: 'Готово', onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert('Не удалось сохранить', getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior="padding"
      keyboardVerticalOffset={insets.top + (Platform.OS === 'ios' ? 44 : 56)}
    >
      <ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
        <Card style={st.patient}>
          <Avatar name={appointment.patientName} />
          <View style={{ flex: 1 }}>
            <Text style={st.name}>{appointment.patientName}</Text>
            <Text style={st.sub}>
              {appointment.serviceName} · {formatDateRu(appointment.startsAt)}, {formatTimeFromIso(appointment.startsAt)}
            </Text>
          </View>
        </Card>

        {q.loading && !q.data ? (
          <LoadingView message="Загружаем шаблоны…" />
        ) : q.error ? (
          <ErrorView message={q.error} onRetry={q.reload} />
        ) : (
          <>
            <SectionTitle>Шаблон документа</SectionTitle>
            <View style={st.wrap}>
              {templates.map((t) => (
                <Chip key={t.id} label={t.title} active={t.id === templateId} onPress={() => pickTemplate(t.id)} />
              ))}
            </View>

            {template?.presets?.length ? (
              <View style={st.presets}>
                <View style={st.presetsHead}>
                  <Ionicons name="flash" size={16} color={colors.primary} />
                  <Text style={st.presetsTitle}>Быстрое заполнение</Text>
                </View>
                <View style={st.wrap}>
                  {template.presets.map((p) => (
                    <Chip key={p.label} label={p.label} onPress={() => applyPreset(p)} />
                  ))}
                </View>
              </View>
            ) : null}

            {template ? (
              <>
                <SectionTitle>{template.title}</SectionTitle>
                <Card>
                  {template.fields.map((f) => (
                    <Input
                      key={f.key}
                      label={`${f.label}${f.required ? ' *' : ''}`}
                      placeholder={f.required ? 'Обязательное поле' : 'Необязательно'}
                      value={values[f.key] ?? ''}
                      onChangeText={(text) => {
                        setValues((v) => ({ ...v, [f.key]: text }));
                        if (text.trim()) setMissing((m) => m.filter((k) => k !== f.key));
                      }}
                      multiline
                      error={missing.includes(f.key) ? 'Заполните это поле' : null}
                    />
                  ))}
                </Card>
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      <View style={[st.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button title="Сохранить протокол" icon="checkmark-circle-outline" onPress={save} loading={saving} disabled={!template} />
      </View>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 40 },
  patient: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presets: { marginTop: spacing.lg, backgroundColor: colors.primarySoft, borderRadius: radii.lg, padding: spacing.md, gap: 10 },
  presetsHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  presetsTitle: { fontSize: 14, fontWeight: '700', color: colors.primary },
  footer: { paddingHorizontal: spacing.lg, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
