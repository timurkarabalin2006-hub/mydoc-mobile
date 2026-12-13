import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Clinic,
  DataMode,
  Session,
  getClinics,
  login as coreLogin,
  logout as coreLogout,
  restoreSession,
} from '../core';
import { getErrorMessage } from '../utils/format';

type Role = Session['role'];

interface AppContextValue {
  session: Session | null;
  bootLoading: boolean;
  bootError: string | null;
  retryBoot: () => Promise<void>;

  signIn: (role: Role, phone: string, password: string, mode: DataMode) => Promise<void>;
  signOut: () => Promise<void>;

  clinics: Clinic[];
  selectedClinic: Clinic | null;
  clinicsLoading: boolean;
  clinicsError: string | null;
  reloadClinics: () => Promise<void>;
  selectClinic: (clinic: Clinic) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [selectedClinic, setSelectedClinic] = useState<Clinic | null>(null);
  const [clinicsLoading, setClinicsLoading] = useState(false);
  const [clinicsError, setClinicsError] = useState<string | null>(null);

  // Номер «поколения» сессии: ответ, пришедший после выхода или смены аккаунта, отбрасывается
  const generation = useRef(0);

  const loadClinicsForSession = useCallback(async (activeSession: Session) => {
    const gen = generation.current;
    setClinicsLoading(true);
    setClinicsError(null);
    try {
      const list = await getClinics(activeSession);
      if (gen !== generation.current) return;
      setClinics(list);
      setSelectedClinic((prev) => list.find((c) => c.id === prev?.id) ?? list[0] ?? null);
    } catch (err) {
      if (gen !== generation.current) return;
      setClinicsError(getErrorMessage(err, 'Не удалось загрузить список клиник'));
    } finally {
      if (gen === generation.current) setClinicsLoading(false);
    }
  }, []);

  const retryBoot = useCallback(async () => {
    setBootLoading(true);
    setBootError(null);
    try {
      const restored = await restoreSession();
      generation.current += 1;
      setSession(restored);
      if (restored) void loadClinicsForSession(restored);
    } catch (err) {
      setBootError(getErrorMessage(err, 'Не удалось восстановить сессию'));
    } finally {
      setBootLoading(false);
    }
  }, [loadClinicsForSession]);

  useEffect(() => {
    void retryBoot();
  }, [retryBoot]);

  const signIn = useCallback(
    async (role: Role, phone: string, password: string, mode: DataMode) => {
      const nextSession = await coreLogin(role, phone, password, mode);
      generation.current += 1;
      setClinics([]);
      setSelectedClinic(null);
      setClinicsError(null);
      setSession(nextSession);
      void loadClinicsForSession(nextSession);
    },
    [loadClinicsForSession],
  );

  const signOut = useCallback(async () => {
    generation.current += 1;
    await coreLogout();
    setSession(null);
    setClinics([]);
    setSelectedClinic(null);
    setClinicsError(null);
    setClinicsLoading(false);
  }, []);

  const reloadClinics = useCallback(async () => {
    if (session) await loadClinicsForSession(session);
  }, [session, loadClinicsForSession]);

  const selectClinic = useCallback((clinic: Clinic) => setSelectedClinic(clinic), []);

  return (
    <AppContext.Provider
      value={{
        session, bootLoading, bootError, retryBoot, signIn, signOut,
        clinics, selectedClinic, clinicsLoading, clinicsError, reloadClinics, selectClinic,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
