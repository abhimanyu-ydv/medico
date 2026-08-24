import React, { useState } from 'react';
import { View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { Customer } from '../../domain/types';
import { CustomerInput, upsertCustomer } from '../../services/patients';
import { useDb } from '../../state/DbContext';
import { useToast } from '../molecules/Toast';
import { Input } from '../atoms/Input';
import { Select } from '../atoms/Select';
import { Stack } from '../atoms/Card';
import { Btn } from '../atoms/Btn';
import { toNumber } from '../../utils/format';

const empty: CustomerInput = { name: '', phone: '' };

/**
 * Single patient form reused by: quick-add during billing, the patients
 * screen, and the edit dialog. Only `name` + `phone` are mandatory so the
 * queue keeps moving; clinical details can be filled in later.
 */
export function PatientForm({
  initial,
  editingId,
  prefillPhone,
  onSaved,
  onCancel,
  compact,
}: {
  initial?: Customer | null;
  editingId?: string;
  prefillPhone?: string;
  onSaved: (customer: Customer, created: boolean) => void;
  onCancel?: () => void;
  compact?: boolean;
}) {
  const { db } = useDb();
  const toast = useToast();
  const [form, setForm] = useState<CustomerInput>(
    initial
      ? {
          name: initial.name,
          phone: initial.phone,
          age: initial.age,
          gender: initial.gender,
          email: initial.email,
          address: initial.address,
          allergies: initial.allergies,
          chronicConditions: initial.chronicConditions,
          bloodGroup: initial.bloodGroup,
          doctorName: initial.doctorName,
          notes: initial.notes,
        }
      : { ...empty, phone: prefillPhone ?? '' },
  );
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof CustomerInput>(key: K, value: CustomerInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const save = () => {
    const result = upsertCustomer(db, form, editingId ?? initial?.id);
    if (!result.ok) {
      setError(result.message);
      toast.error(result.message);
      return;
    }
    toast.success(result.created ? `Patient ${result.customer.patientId} created` : 'Patient updated');
    onSaved(result.customer, result.created);
  };

  return (
    <Stack gap={spacing.md}>
      <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
        <Input
          label="Patient name"
          required
          value={form.name}
          onChangeText={(t) => set('name', t)}
          placeholder="Full name"
          autoCapitalize="words"
          style={{ flex: 1, minWidth: 200 }}
        />
        <Input
          label="Mobile number"
          required
          value={form.phone}
          onChangeText={(t) => set('phone', t.replace(/[^0-9]/g, '').slice(0, 10))}
          placeholder="10-digit mobile"
          keyboardType="phone-pad"
          icon="call-outline"
          hint="Used to look up history and send the bill on WhatsApp"
          error={error}
          style={{ flex: 1, minWidth: 200 }}
        />
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
        <Input
          label="Age"
          value={form.age ? String(form.age) : ''}
          onChangeText={(t) => set('age', toNumber(t, 0) || undefined)}
          keyboardType="number-pad"
          maxLength={3}
          style={{ width: 90 }}
        />
        <Select
          label="Gender"
          value={form.gender ?? ''}
          options={[
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
            { value: 'other', label: 'Other' },
          ]}
          onChange={(v) => set('gender', v as CustomerInput['gender'])}
          style={{ flex: 1, minWidth: 140 }}
        />
        <Select
          label="Blood group"
          value={form.bloodGroup ?? ''}
          options={['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((v) => ({ value: v, label: v }))}
          onChange={(v) => set('bloodGroup', v)}
          style={{ flex: 1, minWidth: 130 }}
        />
      </View>

      {!compact ? (
        <>
          <Input label="Address" value={form.address ?? ''} onChangeText={(t) => set('address', t)} placeholder="Optional" />
          <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
            <Input
              label="Known allergies"
              value={form.allergies ?? ''}
              onChangeText={(t) => set('allergies', t)}
              placeholder="e.g. Penicillin, Sulpha"
              hint="Shown as a red warning at billing"
              style={{ flex: 1, minWidth: 220 }}
            />
            <Input
              label="Chronic conditions"
              value={form.chronicConditions ?? ''}
              onChangeText={(t) => set('chronicConditions', t)}
              placeholder="e.g. Diabetes, Hypertension"
              style={{ flex: 1, minWidth: 220 }}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
            <Input
              label="Regular doctor"
              value={form.doctorName ?? ''}
              onChangeText={(t) => set('doctorName', t)}
              style={{ flex: 1, minWidth: 200 }}
            />
            <Input
              label="Email"
              value={form.email ?? ''}
              onChangeText={(t) => set('email', t)}
              keyboardType="email-address"
              autoCapitalize="none"
              style={{ flex: 1, minWidth: 200 }}
            />
          </View>
          <Input label="Notes" value={form.notes ?? ''} onChangeText={(t) => set('notes', t)} multiline />
        </>
      ) : null}

      <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' }}>
        {onCancel ? <Btn title="Cancel" kind="ghost" onPress={onCancel} /> : null}
        <Btn title={initial ? 'Save changes' : 'Save patient'} icon="save-outline" onPress={save} />
      </View>
    </Stack>
  );
}
