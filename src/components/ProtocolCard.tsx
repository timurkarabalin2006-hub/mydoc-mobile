import React, { useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Protocol } from '../core';
import { colors, radii, shadow, spacing } from '../theme';
import { formatDateTimeRu } from '../utils/format';
import { Button, IconCircle } from './ui';

function protocolText(p: Protocol) {
  const lines = [
    p.title,
    `${formatDateTimeRu(p.createdAt)}${p.doctorName ? ` · ${p.doctorName}` : ''}`,
    '',
    ...p.values.flatMap((v) => [`${v.label}:`, v.value, '']),
    'Отправлено из приложения MyDoc',
  ];
  return lines.join('\n');
}

export function ProtocolCard({ protocol: p, defaultOpen, shareable }: { protocol: Protocol; defaultOpen?: boolean; shareable?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);

  const share = async () => {
    try {
      await Share.share({ title: p.title, message: protocolText(p) });
    } catch {
      Alert.alert('Не удалось открыть меню «Поделиться»');
    }
  };

  return (
    <View style={st.card}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${p.title}, ${formatDateTimeRu(p.createdAt)}`}
        style={st.head}
      >
        <IconCircle name="document-text" />
        <View style={{ flex: 1 }}>
          <Text style={st.title}>{p.title}</Text>
          <Text style={st.sub}>
            {formatDateTimeRu(p.createdAt)}
            {p.doctorName ? ` · ${p.doctorName}` : ''}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>
      {open ? (
        <View style={st.body}>
          {p.values.length ? (
            p.values.map((v, i) => (
              <View key={i} style={st.field}>
                <Text style={st.label}>{v.label}</Text>
                <Text style={st.value} selectable>{v.value}</Text>
              </View>
            ))
          ) : (
            <Text style={st.value}>Нет заполненных полей</Text>
          )}
          {shareable ? (
            <Button title="Поделиться" variant="secondary" icon="share-outline" onPress={share} style={{ height: 44, marginTop: 4 }} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, marginBottom: 10, ...shadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.lg },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  body: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.md, gap: 12 },
  field: { gap: 3 },
  label: { fontSize: 12, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.4 },
  value: { fontSize: 15, color: colors.text, lineHeight: 21 },
});
