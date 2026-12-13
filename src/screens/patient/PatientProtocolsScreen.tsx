import React from 'react';
import { View } from 'react-native';

import { getPatientProtocols, patientIdFor } from '../../core';
import { useApp } from '../../context/AppContext';
import { ProtocolCard } from '../../components/ProtocolCard';
import { ClinicGate, ClinicSwitcher, EmptyView, ErrorView, LoadingView, Screen, SectionTitle } from '../../components/ui';
import { useQuery } from '../../hooks/useQuery';

export function PatientProtocolsScreen() {
  const { session, selectedClinic } = useApp();
  const clinicId = selectedClinic?.id;
  const q = useQuery(session && clinicId ? `protocols:${clinicId}` : null, () =>
    getPatientProtocols(patientIdFor(session!, clinicId), clinicId!),
  );
  const items = q.data ?? [];

  return (
    <Screen title="Протоколы" refreshing={q.loading && items.length > 0} onRefresh={q.reload}>
      <ClinicGate>
        <ClinicSwitcher />
        <SectionTitle>{items.length ? `Заключения врачей · ${items.length}` : 'Заключения врачей'}</SectionTitle>
        {q.loading && !q.data ? (
          <LoadingView />
        ) : q.error ? (
          <ErrorView message={q.error} onRetry={q.reload} />
        ) : !items.length ? (
          <EmptyView
            icon="document-text-outline"
            title="Протоколов пока нет"
            text="После приёма здесь появятся заключения, назначения и рекомендации врача"
          />
        ) : (
          <View>
            {items.map((p, i) => (
              <ProtocolCard key={p.id} protocol={p} defaultOpen={i === 0} shareable />
            ))}
          </View>
        )}
      </ClinicGate>
    </Screen>
  );
}
