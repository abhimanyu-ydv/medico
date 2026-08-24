import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { Customer } from '../../domain/types';
import { useDb } from '../../state/DbContext';
import { isValidPhone, searchCustomers } from '../../services/patients';
import { fmtDate, relativeDays } from '../../utils/dates';
import { initials, money } from '../../utils/format';
import { Sheet } from '../molecules/Sheet';
import { Input } from '../atoms/Input';
import { Txt } from '../atoms/Txt';
import { Btn } from '../atoms/Btn';
import { Badge } from '../atoms/Badge';
import { EmptyState } from '../molecules/EmptyState';
import { PatientForm } from './PatientForm';

/**
 * Attach a patient to a bill.
 * Phone-first search (that's what customers recite), with an inline
 * "not found → create" path so nobody has to leave the billing screen.
 */
export function PatientPicker({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (customer: Customer) => void;
}) {
  const { colors } = useTheme();
  const { db, version } = useDb();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  const results = useMemo(() => searchCustomers(db, query, 30), [db, version, query]);
  const showCreate = query.trim().length > 0 && results.length === 0;

  const close = () => {
    setQuery('');
    setCreating(false);
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={creating ? 'New patient' : 'Find patient'}
      subtitle={creating ? 'Only name and mobile are required' : 'Search by mobile number, name or patient ID'}
      width={640}
    >
      {creating ? (
        <PatientForm
          prefillPhone={isValidPhone(query) ? query : undefined}
          onSaved={(c) => {
            onSelect(c);
            close();
          }}
          onCancel={() => setCreating(false)}
        />
      ) : (
        <>
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder="Mobile number, name or PT-000123"
            icon="search"
            autoFocus
            autoCapitalize="none"
          />

          {results.length === 0 ? (
            <EmptyState
              icon="person-add-outline"
              title={showCreate ? 'No patient found' : 'No patients yet'}
              message={showCreate ? 'Create a record so their history is saved for next time.' : undefined}
              actionLabel="Add new patient"
              onAction={() => setCreating(true)}
              compact
            />
          ) : (
            <ScrollView style={{ maxHeight: 380 }}>
              <View style={{ gap: spacing.sm }}>
                {results.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      onSelect(c);
                      close();
                    }}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      padding: spacing.md,
                      borderRadius: radius.md,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: pressed ? colors.surfaceSunken : colors.surface,
                    })}
                  >
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: radius.pill,
                        backgroundColor: colors.brandSoft,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Txt variant="label" tone="brand">
                        {initials(c.name)}
                      </Txt>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Txt variant="label">{c.name}</Txt>
                        <Badge label={c.patientId} tone="info" />
                        {c.allergies ? <Badge label="Allergy" tone="danger" icon="warning" /> : null}
                        {c.creditBalance > 0 ? <Badge label={`Due ${money(c.creditBalance)}`} tone="warn" /> : null}
                      </View>
                      <Txt variant="caption" tone="muted">
                        {c.phone}
                        {c.age ? ` · ${c.age}y` : ''}
                        {c.gender ? ` · ${c.gender}` : ''}
                      </Txt>
                      <Txt variant="caption" tone="faint">
                        {c.lastVisitAt ? `Last visit ${relativeDays(c.lastVisitAt)} (${fmtDate(c.lastVisitAt)})` : 'No purchases yet'}
                      </Txt>
                    </View>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          )}

          <Btn title="Add new patient" icon="person-add-outline" kind="outline" onPress={() => setCreating(true)} full />
        </>
      )}
    </Sheet>
  );
}
