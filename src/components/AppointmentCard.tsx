import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Appointment } from '../core';
import { colors, radii, spacing } from '../theme';
import { formatTimeFromIso, parseYmd } from '../utils/format';
import { Card, StatusBadge } from './ui';

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function AppointmentCard({
  appointment: a,
  subtitle,
  onPress,
  children,
}: {
  appointment: Appointment;
  subtitle?: string;
  onPress?: () => void;
  children?: React.ReactNode;
}) {
  const d = parseYmd(a.startsAt);
  const muted = a.status !== 'planned';
  return (
    <Card onPress={onPress} style={{ marginBottom: 10 }}>
      <View style={st.row}>
        <View style={[st.date, muted && { backgroundColor: colors.surfaceAlt }]}>
          <Text style={[st.day, muted && { color: colors.textSecondary }]}>{d.getDate()}</Text>
          <Text style={[st.month, muted && { color: colors.textMuted }]}>{MONTHS[d.getMonth()]}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={st.top}>
            <Text style={st.time}>{formatTimeFromIso(a.startsAt)}</Text>
            <StatusBadge status={a.status} />
          </View>
          <Text style={st.title} numberOfLines={1}>{a.serviceName}</Text>
          <View style={st.meta}>
            <Ionicons name="person-outline" size={14} color={colors.textMuted} />
            <Text style={st.metaText} numberOfLines={1}>{subtitle ?? a.doctorName}</Text>
          </View>
        </View>
        {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
      </View>
      {children}
    </Card>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  date: { width: 56, height: 60, borderRadius: radii.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  day: { fontSize: 22, fontWeight: '800', color: colors.primary },
  month: { fontSize: 12, fontWeight: '600', color: colors.primary },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  time: { fontSize: 17, fontWeight: '800', color: colors.text },
  title: { fontSize: 15, fontWeight: '600', color: colors.text, marginTop: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  metaText: { fontSize: 13, color: colors.textSecondary, flex: 1 },
});
