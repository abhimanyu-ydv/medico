import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { spacing } from '../theme/tokens';
import { Customer } from '../domain/types';
import { useDb } from '../state/DbContext';
import { useNav } from '../state/NavContext';
import { searchCustomers } from '../services/patients';
import { money, num } from '../utils/format';
import { fmtDate, relativeDays } from '../utils/dates';
import { Screen } from '../components/molecules/Screen';
import { Card, Grid, Stack } from '../components/atoms/Card';
import { Input } from '../components/atoms/Input';
import { Btn } from '../components/atoms/Btn';
import { Txt } from '../components/atoms/Txt';
import { Badge } from '../components/atoms/Badge';
import { Column, Table } from '../components/molecules/Table';
import { EmptyState } from '../components/molecules/EmptyState';
import { StatCard } from '../components/molecules/StatCard';
import { Sheet } from '../components/molecules/Sheet';
import { PatientForm } from '../components/organisms/PatientForm';
import { creditOutstanding } from '../services/reports';

export function PatientsScreen() {
  const { db, version } = useDb();
  const nav = useNav();
  const [query, setQuery] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  const rows = useMemo(() => searchCustomers(db, query, 300), [db, version, query]);
  const stats = useMemo(() => {
    const all = db.customers.all();
    const dues = creditOutstanding(db);
    const thisMonth = all.filter((c) => c.createdAt.slice(0, 7) === new Date().toISOString().slice(0, 7));
    return {
      total: all.length,
      newThisMonth: thisMonth.length,
      dueAmount: dues.reduce((s, d) => s + d.amount, 0),
      dueCount: dues.length,
    };
  }, [db, version]);

  const columns: Column<Customer>[] = [
    {
      key: 'name',
      title: 'Patient',
      flex: 2,
      render: (c) => (
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
            <Txt variant="label">{c.name}</Txt>
            {c.allergies ? <Badge label="Allergy" tone="danger" icon="warning" /> : null}
          </View>
          <Txt variant="caption" tone="muted">
            {c.patientId} · {c.phone}
          </Txt>
        </View>
      ),
    },
    {
      key: 'profile',
      title: 'Profile',
      flex: 1,
      hideOnPhone: true,
      render: (c) => (
        <Txt variant="caption" tone="muted">
          {[c.age ? `${c.age}y` : null, c.gender, c.bloodGroup].filter(Boolean).join(' · ') || '—'}
        </Txt>
      ),
    },
    {
      key: 'lastVisit',
      title: 'Last visit',
      flex: 1,
      hideOnPhone: true,
      render: (c) => (
        <View>
          <Txt variant="caption">{c.lastVisitAt ? relativeDays(c.lastVisitAt) : 'Never'}</Txt>
          {c.lastVisitAt ? (
            <Txt variant="caption" tone="faint">
              {fmtDate(c.lastVisitAt)}
            </Txt>
          ) : null}
        </View>
      ),
    },
    {
      key: 'credit',
      title: 'Khata',
      flex: 1,
      align: 'right',
      render: (c) =>
        c.creditBalance > 0 ? <Badge label={money(c.creditBalance)} tone="warn" /> : <Txt variant="caption" tone="faint">—</Txt>,
    },
    {
      key: 'action',
      title: '',
      width: 92,
      align: 'right',
      render: (c) => <Btn title="History" size="sm" kind="secondary" onPress={() => nav.navigate('patient', { id: c.id })} />,
    },
  ];

  return (
    <Screen
      title="Patients"
      subtitle="Search by mobile number to pull up a full purchase history"
      actions={<Btn title="New patient" icon="person-add-outline" size="sm" onPress={() => setAddOpen(true)} />}
    >
      <Stack gap={spacing.lg}>
        <Grid min={230} gap={spacing.md}>
          <StatCard label="Registered patients" value={num(stats.total)} icon="people-outline" tone="brand" />
          <StatCard label="New this month" value={num(stats.newThisMonth)} icon="person-add-outline" tone="info" />
          <StatCard
            label="Khata outstanding"
            value={money(stats.dueAmount)}
            sub={`${stats.dueCount} patient(s)`}
            icon="time-outline"
            tone={stats.dueAmount > 0 ? 'warn' : 'ok'}
          />
        </Grid>

        <Card padded>
          <Input value={query} onChangeText={setQuery} placeholder="Mobile number, name or patient ID" icon="search" />
        </Card>

        <Card padded={false}>
          <Table
            columns={columns}
            rows={rows}
            keyExtractor={(c) => c.id}
            onRowPress={(c) => nav.navigate('patient', { id: c.id })}
            minWidth={820}
            empty={
              <EmptyState
                icon="people-outline"
                title={query ? 'No patient matches that' : 'No patients yet'}
                message="Patients are created automatically when you attach one to a bill."
                actionLabel="Add patient"
                onAction={() => setAddOpen(true)}
              />
            }
          />
        </Card>
      </Stack>

      <Sheet visible={addOpen} onClose={() => setAddOpen(false)} title="New patient" width={640}>
        <PatientForm
          onSaved={(c) => {
            setAddOpen(false);
            nav.navigate('patient', { id: c.id });
          }}
          onCancel={() => setAddOpen(false)}
        />
      </Sheet>
    </Screen>
  );
}
