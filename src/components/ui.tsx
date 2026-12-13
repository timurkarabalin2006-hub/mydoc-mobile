import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Appointment } from '../core';
import { useApp } from '../context/AppContext';
import { colors, radii, shadow, spacing } from '../theme';
import { DayOption } from '../utils/format';

type IconName = keyof typeof Ionicons.glyphMap;

/* ---------- Экран с крупным заголовком ---------- */

interface ScreenProps {
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  footer?: React.ReactNode;
  scroll?: boolean;
}

export function Screen({ title, subtitle, right, children, refreshing, onRefresh, footer, scroll = true }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const header = title ? (
    <View style={s.header}>
      <View style={{ flex: 1 }}>
        {subtitle ? <Text style={s.headerSub}>{subtitle}</Text> : null}
        <Text style={s.headerTitle} numberOfLines={1}>{title}</Text>
      </View>
      {right}
    </View>
  ) : null;

  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            ) : undefined
          }
        >
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[s.content, { flex: 1 }]}>
          {header}
          {children}
        </View>
      )}
      {footer}
    </View>
  );
}

/* ---------- Базовые блоки ---------- */

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionTitle({ children, action, onAction }: { children: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.sectionRow}>
      <Text style={s.sectionTitle}>{children}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button">
          <Text style={s.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}

export function Button({ title, onPress, variant = 'primary', loading, disabled, icon, style }: ButtonProps) {
  const palette = {
    primary: { bg: colors.primary, fg: colors.white },
    secondary: { bg: colors.primarySoft, fg: colors.primary },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    ghost: { bg: 'transparent', fg: colors.primary },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: palette.bg },
        off && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={palette.fg} /> : null}
          <Text style={[s.buttonText, { color: palette.fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

interface InputProps extends TextInputProps {
  label?: string;
  icon?: IconName;
  /** Текст ошибки под полем, рамка становится красной */
  error?: string | null;
  /** Элемент справа внутри поля (например, «показать пароль») */
  right?: React.ReactNode;
}

export function Input({ label, icon, error, right, style, ...props }: InputProps) {
  const [focused, setFocused] = useState(false);
  const multi = !!props.multiline;
  return (
    <View style={{ marginBottom: spacing.md }}>
      {label ? <Text style={s.inputLabel}>{label}</Text> : null}
      <View
        style={[
          s.inputBox,
          focused && s.inputFocused,
          !!error && s.inputError,
          multi && { alignItems: 'flex-start' },
          props.editable === false && { backgroundColor: colors.surfaceAlt },
        ]}
      >
        {icon ? <Ionicons name={icon} size={18} color={colors.textMuted} style={{ marginRight: 10, marginTop: multi ? 15 : 0 }} /> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={label}
          {...props}
          onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
          style={[s.input, multi && s.inputMulti, style]}
        />
        {right ? <View style={{ marginLeft: 8, alignSelf: 'center' }}>{right}</View> : null}
      </View>
      {error ? <Text style={s.inputErrorText}>{error}</Text> : null}
    </View>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.segment}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[s.segmentItem, active && s.segmentActive]}
          >
            <Text style={[s.segmentText, active && s.segmentTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, active, onPress, style }: { label: string; active?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      style={[s.chip, active && s.chipActive, style]}
    >
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  return (
    <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[s.avatarText, { fontSize: size * 0.36 }]}>{initials || '?'}</Text>
    </View>
  );
}

export function IconCircle({ name, color = colors.primary, bg = colors.primarySoft, size = 40 }: { name: IconName; color?: string; bg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2.6, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size * 0.5} color={color} />
    </View>
  );
}

export function InfoRow({ icon, label, value, last }: { icon: IconName; label: string; value: string; last?: boolean }) {
  return (
    <View style={[s.infoRow, !last && s.divider]}>
      <Ionicons name={icon} size={18} color={colors.textMuted} />
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const STATUS: Record<Appointment['status'], { label: string; fg: string; bg: string }> = {
  planned: { label: 'Запланирован', fg: colors.primary, bg: colors.primarySoft },
  done: { label: 'Завершён', fg: colors.success, bg: colors.successSoft },
  cancelled: { label: 'Отменён', fg: colors.danger, bg: colors.dangerSoft },
};

export function StatusBadge({ status }: { status: Appointment['status'] }) {
  const st = STATUS[status];
  return (
    <View style={[s.badge, { backgroundColor: st.bg }]}>
      <Text style={[s.badgeText, { color: st.fg }]}>{st.label}</Text>
    </View>
  );
}

/* ---------- Лента дат ---------- */

export function DateStrip({ days, value, onChange }: { days: DayOption[]; value: string; onChange: (ymd: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
      {days.map((d) => {
        const active = d.ymd === value;
        return (
          <Pressable
            key={d.ymd}
            onPress={() => onChange(d.ymd)}
            accessibilityRole="button"
            accessibilityLabel={d.labelFull}
            accessibilityState={{ selected: active }}
            style={[s.day, active && s.dayActive]}
          >
            <Text style={[s.dayWeek, active && { color: 'rgba(255,255,255,0.92)' }]}>
              {d.isToday ? 'Сег' : d.weekday === 'Завтра' ? 'Зав' : d.weekday}
            </Text>
            <Text style={[s.dayNum, active && { color: colors.white }]}>{d.dayNumber}</Text>
            <Text style={[s.dayMonth, active && { color: 'rgba(255,255,255,0.92)' }]}>{d.monthShort}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* ---------- Переключатель клиники ---------- */

export function ClinicSwitcher() {
  const { clinics, selectedClinic, selectClinic } = useApp();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  if (!selectedClinic) return null;
  const many = clinics.length > 1;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={!many}
        accessibilityRole="button"
        accessibilityLabel={`Клиника: ${selectedClinic.name}${many ? '. Нажмите, чтобы сменить' : ''}`}
        style={({ pressed }) => [s.switcher, pressed && { opacity: 0.85 }]}
      >
        <IconCircle name="business" size={36} />
        <View style={{ flex: 1 }}>
          <Text style={s.switcherLabel}>Клиника</Text>
          <Text style={s.switcherName} numberOfLines={1}>{selectedClinic.name}</Text>
        </View>
        {many ? (
          <View style={s.switcherBtn}>
            <Text style={s.switcherBtnText}>Сменить</Text>
            <Ionicons name="chevron-down" size={14} color={colors.primary} />
          </View>
        ) : null}
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Закрыть">
          <Pressable style={[s.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
            <View style={s.grabber} />
            <Text style={s.sheetTitle}>Выберите клинику</Text>
            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 10 }}>
              {clinics.map((c) => {
                const active = c.id === selectedClinic.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => { selectClinic(c); setOpen(false); }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[s.sheetItem, active && { borderColor: colors.primary, backgroundColor: colors.primarySoft }]}
                  >
                    <IconCircle name="business-outline" size={38} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.sheetItemTitle}>{c.name}</Text>
                      {c.address ? <Text style={s.sheetItemSub}>{c.address}</Text> : null}
                    </View>
                    {active ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/** Пока клиники не загружены, экран не показывает ложное «пусто» */
export function ClinicGate({ children }: { children: React.ReactNode }) {
  const { clinicsLoading, clinicsError, selectedClinic, reloadClinics } = useApp();
  if (clinicsError) return <ErrorView message={clinicsError} onRetry={reloadClinics} />;
  if (!selectedClinic) {
    return clinicsLoading ? (
      <LoadingView message="Загружаем клиники…" />
    ) : (
      <EmptyView
        icon="business-outline"
        title="Нет доступных клиник"
        text="В MyDoc не найдено клиник, связанных с вашим аккаунтом"
        action="Обновить"
        onAction={reloadClinics}
      />
    );
  }
  return <>{children}</>;
}

/* ---------- Состояния ---------- */

export function LoadingView({ message = 'Загрузка…' }: { message?: string }) {
  return (
    <View style={s.state}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={s.stateText}>{message}</Text>
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={s.state}>
      <IconCircle name="cloud-offline-outline" color={colors.danger} bg={colors.dangerSoft} size={56} />
      <Text style={s.stateTitle}>Что-то пошло не так</Text>
      <Text style={s.stateText}>{message}</Text>
      {onRetry ? <Button title="Повторить" icon="refresh" variant="secondary" onPress={onRetry} style={{ marginTop: spacing.lg, alignSelf: 'center', paddingHorizontal: 28 }} /> : null}
    </View>
  );
}

export function EmptyView({ icon = 'file-tray-outline', title, text, action, onAction }: { icon?: IconName; title: string; text?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.state}>
      <IconCircle name={icon} size={56} color={colors.textMuted} bg={colors.surfaceAlt} />
      <Text style={s.stateTitle}>{title}</Text>
      {text ? <Text style={s.stateText}>{text}</Text> : null}
      {action && onAction ? <Button title={action} variant="secondary" onPress={onAction} style={{ marginTop: spacing.lg, alignSelf: 'center', paddingHorizontal: 28 }} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.lg, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.md },
  headerSub: { fontSize: 14, color: colors.textSecondary, marginBottom: 2 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },

  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, ...shadow },

  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.md },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  sectionAction: { fontSize: 14, fontWeight: '600', color: colors.primary },

  button: { height: 52, borderRadius: radii.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: spacing.lg },
  buttonText: { fontSize: 16, fontWeight: '700' },

  inputLabel: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  inputBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.md, paddingHorizontal: 14 },
  inputFocused: { borderColor: colors.primary },
  input: { flex: 1, height: 52, fontSize: 16, color: colors.text },
  // Многострочное поле растёт вместе с текстом
  inputMulti: { height: undefined, minHeight: 96, maxHeight: 260, paddingTop: 14, paddingBottom: 14, textAlignVertical: 'top', lineHeight: 21 },
  inputError: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  inputErrorText: { color: colors.danger, fontSize: 13, fontWeight: '600', marginTop: 6 },

  segment: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radii.md, padding: 4 },
  segmentItem: { flex: 1, height: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: colors.surface, ...shadow },
  segmentText: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  segmentTextActive: { color: colors.text },

  chip: { paddingHorizontal: 16, height: 44, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 15, fontWeight: '600', color: colors.text },
  chipTextActive: { color: colors.white },

  avatar: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '700', color: colors.primary },

  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  infoLabel: { fontSize: 15, color: colors.textSecondary, flex: 1 },
  infoValue: { fontSize: 15, fontWeight: '600', color: colors.text, maxWidth: '60%' },

  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },

  day: { width: 58, paddingVertical: 10, borderRadius: radii.md, backgroundColor: colors.surface, alignItems: 'center', borderWidth: 1.5, borderColor: colors.border },
  dayActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayWeek: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  dayNum: { fontSize: 20, fontWeight: '800', color: colors.text, marginVertical: 2 },
  dayMonth: { fontSize: 12, color: colors.textMuted },

  switcher: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radii.lg, padding: 12, ...shadow },
  switcherLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  switcherName: { fontSize: 15, fontWeight: '700', color: colors.text },
  switcherBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill },
  switcherBtnText: { fontSize: 13, fontWeight: '700', color: colors.primary },

  backdrop: { flex: 1, backgroundColor: 'rgba(11,18,32,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: 10 },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 6 },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 4 },
  sheetItem: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radii.md, borderWidth: 1.5, borderColor: colors.border },
  sheetItemTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  sheetItemSub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },

  state: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: spacing.xl },
  stateTitle: { fontSize: 17, fontWeight: '700', color: colors.text, marginTop: spacing.lg, textAlign: 'center' },
  stateText: { fontSize: 14, color: colors.textSecondary, marginTop: 6, textAlign: 'center', lineHeight: 20 },
});
