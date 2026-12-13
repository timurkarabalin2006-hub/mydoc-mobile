import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { BottomTabNavigationOptions, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../context/AppContext';
import { ErrorView, LoadingView } from '../components/ui';
import { colors } from '../theme';
import { DoctorStackParamList, DoctorTabParamList, PatientTabParamList } from './types';

import { LoginScreen } from '../screens/LoginScreen';
import { PatientClinicsScreen } from '../screens/patient/PatientClinicsScreen';
import { PatientBookingScreen } from '../screens/patient/PatientBookingScreen';
import { PatientAppointmentsScreen } from '../screens/patient/PatientAppointmentsScreen';
import { PatientProtocolsScreen } from '../screens/patient/PatientProtocolsScreen';
import { PatientProfileScreen } from '../screens/patient/PatientProfileScreen';
import { DoctorClinicsScreen } from '../screens/doctor/DoctorClinicsScreen';
import { DoctorScheduleScreen } from '../screens/doctor/DoctorScheduleScreen';
import { DoctorPatientCardScreen } from '../screens/doctor/DoctorPatientCardScreen';
import { DoctorProtocolFormScreen } from '../screens/doctor/DoctorProtocolFormScreen';

const PatientTab = createBottomTabNavigator<PatientTabParamList>();
const DoctorTab = createBottomTabNavigator<DoctorTabParamList>();
const DoctorStack = createNativeStackNavigator<DoctorStackParamList>();

type IconName = keyof typeof Ionicons.glyphMap;

const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border, primary: colors.primary },
};

const tabOptions = (icons: Record<string, IconName>): ((p: { route: { name: string } }) => BottomTabNavigationOptions) =>
  ({ route }) => ({
    headerShown: false,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.textMuted,
    tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
    tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
    tabBarAllowFontScaling: false,
    tabBarIcon: ({ color, focused }) => {
      const base = icons[route.name] ?? 'ellipse';
      return <Ionicons name={(focused ? base : `${base}-outline`) as IconName} size={24} color={color} />;
    },
  });

function PatientTabs() {
  return (
    <PatientTab.Navigator
      screenOptions={tabOptions({
        PatientClinics: 'home',
        PatientBooking: 'add-circle',
        PatientAppointments: 'calendar',
        PatientProtocols: 'document-text',
        PatientProfile: 'person',
      })}
    >
      <PatientTab.Screen name="PatientClinics" component={PatientClinicsScreen} options={{ title: 'Главная' }} />
      <PatientTab.Screen name="PatientBooking" component={PatientBookingScreen} options={{ title: 'Запись' }} />
      <PatientTab.Screen name="PatientAppointments" component={PatientAppointmentsScreen} options={{ title: 'Визиты' }} />
      <PatientTab.Screen name="PatientProtocols" component={PatientProtocolsScreen} options={{ title: 'Протоколы' }} />
      <PatientTab.Screen name="PatientProfile" component={PatientProfileScreen} options={{ title: 'Профиль' }} />
    </PatientTab.Navigator>
  );
}

function DoctorTabs() {
  return (
    <DoctorTab.Navigator screenOptions={tabOptions({ DoctorSchedule: 'calendar', DoctorClinics: 'person' })}>
      <DoctorTab.Screen name="DoctorSchedule" component={DoctorScheduleScreen} options={{ title: 'Расписание' }} />
      <DoctorTab.Screen name="DoctorClinics" component={DoctorClinicsScreen} options={{ title: 'Профиль' }} />
    </DoctorTab.Navigator>
  );
}

function DoctorNavigator() {
  return (
    <DoctorStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontSize: 17, fontWeight: '700', color: colors.text },
        headerShadowVisible: false,
        headerBackTitle: 'Назад',
      }}
    >
      <DoctorStack.Screen name="DoctorHome" component={DoctorTabs} options={{ headerShown: false }} />
      <DoctorStack.Screen name="DoctorPatientCard" component={DoctorPatientCardScreen} options={{ title: 'Карточка пациента' }} />
      <DoctorStack.Screen name="DoctorProtocolForm" component={DoctorProtocolFormScreen} options={{ title: 'Протокол приёма' }} />
    </DoctorStack.Navigator>
  );
}

export function RootNavigator() {
  const { session, bootLoading, bootError, retryBoot } = useApp();

  if (bootLoading) return <View style={st.boot}><LoadingView message="Запуск MyDoc…" /></View>;
  if (bootError) return <View style={st.boot}><ErrorView message={bootError} onRetry={retryBoot} /></View>;

  return (
    <NavigationContainer theme={navTheme}>
      {!session ? <LoginScreen /> : session.role === 'patient' ? <PatientTabs /> : <DoctorNavigator />}
    </NavigationContainer>
  );
}

const st = StyleSheet.create({ boot: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center' } });
