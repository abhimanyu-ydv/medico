import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { spacing } from '../theme/tokens';
import { Role, User } from '../domain/types';
import { ROLE_OPTIONS } from '../domain/defaults';
import { useDb } from '../state/DbContext';
import { useAuth } from '../state/AuthContext';
import { changePassword, createUser, resetPassword } from '../services/auth';
import { fmtDateTime } from '../utils/dates';
import { Screen } from '../components/molecules/Screen';
import { Card, Stack } from '../components/atoms/Card';
import { Input } from '../components/atoms/Input';
import { Select } from '../components/atoms/Select';
import { Btn, IconBtn } from '../components/atoms/Btn';
import { Txt } from '../components/atoms/Txt';
import { Badge } from '../components/atoms/Badge';
import { Column, Table } from '../components/molecules/Table';
import { Sheet } from '../components/molecules/Sheet';
import { EmptyState } from '../components/molecules/EmptyState';
import { useToast } from '../components/molecules/Toast';

/** Staff accounts and what each role may do. Admin-only screen. */
export function UsersScreen() {
  const { db, version } = useDb();
  const { user: me } = useAuth();
  const toast = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [resetFor, setResetFor] = useState<User | null>(null);
  const [pwOpen, setPwOpen] = useState(false);

  const users = useMemo(() => [...db.users.all()].sort((a, b) => a.fullName.localeCompare(b.fullName)), [db, version]);
  const audit = useMemo(() => [...db.audit.all()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 25), [db, version]);

  const toggleActive = (u: User) => {
    if (u.id === me?.id) {
      toast.error('You cannot disable your own account');
      return;
    }
    db.users.update(u.id, { active: !u.active });
    toast.success(u.active ? `${u.fullName} disabled` : `${u.fullName} enabled`);
  };

  const columns: Column<User>[] = [
    {
      key: 'name',
      title: 'Staff member',
      flex: 2,
      render: (u) => (
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
            <Txt variant="label">{u.fullName}</Txt>
            {u.id === me?.id ? <Badge label="You" tone="info" /> : null}
            {!u.active ? <Badge label="Disabled" tone="danger" /> : null}
            {u.lockedUntil && new Date(u.lockedUntil) > new Date() ? <Badge label="Locked" tone="warn" icon="lock-closed" /> : null}
          </View>
          <Txt variant="caption" tone="muted">
            @{u.username}
            {u.regNo ? ` · Reg ${u.regNo}` : ''}
          </Txt>
        </View>
      ),
    },
    { key: 'role', title: 'Role', flex: 1, render: (u) => <Badge label={u.role} tone={u.role === 'admin' ? 'brand' : 'neutral'} /> },
    {
      key: 'last',
      title: 'Last sign-in',
      flex: 1,
      hideOnPhone: true,
      render: (u) => (
        <Txt variant="caption" tone="muted">
          {u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : 'Never'}
        </Txt>
      ),
    },
    {
      key: 'actions',
      title: '',
      width: 120,
      align: 'right',
      render: (u) => (
        <View style={{ flexDirection: 'row' }}>
          <IconBtn icon="key-outline" onPress={() => setResetFor(u)} label="Reset password" />
          <IconBtn
            icon={u.active ? 'person-remove-outline' : 'person-add-outline'}
            tone={u.active ? 'danger' : 'brand'}
            onPress={() => toggleActive(u)}
            label="Toggle"
          />
        </View>
      ),
    },
  ];

  return (
    <Screen
      title="Staff & access"
      subtitle="Each person gets their own login — every bill records who raised it"
      actions={
        <>
          <Btn title="Change my password" icon="lock-closed-outline" kind="secondary" size="sm" onPress={() => setPwOpen(true)} />
          <Btn title="Add staff" icon="person-add-outline" size="sm" onPress={() => setAddOpen(true)} />
        </>
      }
    >
      <Stack gap={spacing.lg}>
        <Card padded={false}>
          <Table columns={columns} rows={users} keyExtractor={(u) => u.id} minWidth={720} empty={<EmptyState icon="people-outline" title="No staff yet" />} />
        </Card>

        <Card title="What each role can do">
          <Stack gap={spacing.md}>
            {ROLE_OPTIONS.map((r) => (
              <View key={r.value} style={{ gap: 2 }}>
                <Txt variant="label">{r.label}</Txt>
                <Txt variant="caption" tone="muted">
                  {r.hint}
                </Txt>
              </View>
            ))}
          </Stack>
        </Card>

        <Card title="Recent activity" subtitle="Audit trail of logins, bills and returns">
          {audit.length === 0 ? (
            <EmptyState icon="document-text-outline" title="Nothing logged yet" compact />
          ) : (
            <Stack gap={spacing.sm}>
              {audit.map((a) => (
                <View key={a.id} style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
                  <Txt variant="caption" tone="faint" style={{ width: 150 }}>
                    {fmtDateTime(a.createdAt)}
                  </Txt>
                  <View style={{ flex: 1 }}>
                    <Txt variant="caption">
                      <Txt variant="caption" bold>
                        {a.userName}
                      </Txt>{' '}
                      — {a.action}
                    </Txt>
                    {a.detail ? (
                      <Txt variant="caption" tone="faint">
                        {a.detail}
                      </Txt>
                    ) : null}
                  </View>
                </View>
              ))}
            </Stack>
          )}
        </Card>
      </Stack>

      <AddUserSheet visible={addOpen} onClose={() => setAddOpen(false)} />
      <ResetSheet user={resetFor} onClose={() => setResetFor(null)} />
      <ChangePasswordSheet visible={pwOpen} onClose={() => setPwOpen(false)} />
    </Screen>
  );
}

function AddUserSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { db } = useDb();
  const toast = useToast();
  const [form, setForm] = useState({ fullName: '', username: '', password: '', role: 'cashier' as Role, phone: '', regNo: '' });

  const save = () => {
    const result = createUser(db, form);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(`${result.user.fullName} can now sign in`);
    setForm({ fullName: '', username: '', password: '', role: 'cashier', phone: '', regNo: '' });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Add staff member"
      footer={
        <>
          <Btn title="Cancel" kind="ghost" onPress={onClose} />
          <Btn title="Create account" onPress={save} />
        </>
      }
    >
      <Input label="Full name" required value={form.fullName} onChangeText={(t) => setForm((f) => ({ ...f, fullName: t }))} autoCapitalize="words" />
      <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
        <Input label="Username" required value={form.username} onChangeText={(t) => setForm((f) => ({ ...f, username: t }))} autoCapitalize="none" style={{ flex: 1, minWidth: 160 }} />
        <Input label="Password" required value={form.password} onChangeText={(t) => setForm((f) => ({ ...f, password: t }))} secure hint="6+ characters with a letter and a number" style={{ flex: 1, minWidth: 160 }} />
      </View>
      <Select label="Role" value={form.role} options={ROLE_OPTIONS} onChange={(v) => setForm((f) => ({ ...f, role: v }))} />
      <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
        <Input label="Phone" value={form.phone} onChangeText={(t) => setForm((f) => ({ ...f, phone: t }))} keyboardType="phone-pad" style={{ flex: 1, minWidth: 160 }} />
        <Input label="Pharmacist reg. no." value={form.regNo} onChangeText={(t) => setForm((f) => ({ ...f, regNo: t }))} style={{ flex: 1, minWidth: 160 }} />
      </View>
    </Sheet>
  );
}

function ResetSheet({ user, onClose }: { user: User | null; onClose: () => void }) {
  const { db } = useDb();
  const toast = useToast();
  const [password, setPassword] = useState('');

  const save = () => {
    if (!user) return;
    const result = resetPassword(db, user.id, password);
    if (!result.ok) {
      toast.error(result.message ?? 'Could not reset');
      return;
    }
    toast.success(`Password reset for ${user.fullName}`);
    setPassword('');
    onClose();
  };

  return (
    <Sheet
      visible={!!user}
      onClose={onClose}
      title={`Reset password — ${user?.fullName ?? ''}`}
      subtitle="Share the new password with them directly, then ask them to change it."
      footer={
        <>
          <Btn title="Cancel" kind="ghost" onPress={onClose} />
          <Btn title="Reset password" kind="danger" onPress={save} />
        </>
      }
    >
      <Input label="New password" value={password} onChangeText={setPassword} secure autoFocus hint="6+ characters with a letter and a number" />
    </Sheet>
  );
}

function ChangePasswordSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { db } = useDb();
  const { user } = useAuth();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');

  const save = () => {
    if (!user) return;
    const result = changePassword(db, user.id, current, next);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success('Password changed');
    setCurrent('');
    setNext('');
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Change my password"
      footer={
        <>
          <Btn title="Cancel" kind="ghost" onPress={onClose} />
          <Btn title="Update password" onPress={save} />
        </>
      }
    >
      <Input label="Current password" value={current} onChangeText={setCurrent} secure />
      <Input label="New password" value={next} onChangeText={setNext} secure hint="6+ characters with a letter and a number" />
    </Sheet>
  );
}
