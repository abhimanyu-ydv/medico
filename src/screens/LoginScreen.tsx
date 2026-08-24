import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { glow, radius, shadow, spacing } from '../theme/tokens';
import { Gradient, Glow } from '../components/atoms/Gradient';
import { Txt } from '../components/atoms/Txt';
import { Input } from '../components/atoms/Input';
import { Btn } from '../components/atoms/Btn';
import { Card, Stack } from '../components/atoms/Card';
import { useAuth } from '../state/AuthContext';
import { useDb } from '../state/DbContext';

/** Gate for the whole app — nothing renders until a valid staff account signs in. */
export function LoginScreen() {
  const { colors, isDesktop } = useTheme();
  const { signIn } = useAuth();
  const { db } = useDb();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!username.trim() || !password) {
      setError('Enter your username and password');
      return;
    }
    setBusy(true);
    setError(null);
    // hashing is CPU-bound; yield a frame so the spinner paints
    setTimeout(() => {
      const result = signIn(username, password);
      if (!result.ok) setError(result.message ?? 'Could not sign in');
      setBusy(false);
    }, 30);
  };

  const Brand = (
    <Gradient
      name="hero"
      direction="diagonal"
      style={{ flex: 1, padding: spacing.xxl, justifyContent: 'center', gap: spacing.xl }}
    >
      {/* decorative blooms give the flat panel some depth */}
      <Glow color={colors.brand} size={460} opacity={0.30} style={{ top: -140, left: -120 }} />
      <Glow color={colors.accent} size={380} opacity={0.20} style={{ bottom: -120, right: -100 }} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Gradient
          name="brand"
          style={[
            {
              width: 52,
              height: 52,
              borderRadius: radius.lg,
              alignItems: 'center',
              justifyContent: 'center',
            },
            glow(colors.brand, 0.55),
          ]}
        >
          <Ionicons name="medkit" size={28} color="#fff" />
        </Gradient>
        <View>
          <Txt variant="heading" style={{ color: '#fff' }}>
            {db.settings.storeName}
          </Txt>
          <Txt variant="caption" style={{ color: colors.sidebarText }}>
            Pharmacy management system
          </Txt>
        </View>
      </View>

      <View style={{ gap: spacing.lg, maxWidth: 380 }}>
        {[
          { icon: 'flash-outline', title: 'Bill in seconds', body: 'Type-ahead search across brand names and salts, FEFO batch picking, split payments.' },
          { icon: 'shield-checkmark-outline', title: 'Never sell expired stock', body: 'Expiry is checked on every line, with 30/90-day alerts before money is lost.' },
          { icon: 'people-outline', title: 'Patient history on tap', body: 'Look up any customer by phone number and resend their bill on WhatsApp.' },
        ].map((f) => (
          <View key={f.title} style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: radius.md,
                backgroundColor: 'rgba(255,255,255,0.08)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.12)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={f.icon as any} size={19} color={colors.brandLight} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="label" style={{ color: '#fff' }}>
                {f.title}
              </Txt>
              <Txt variant="caption" style={{ color: colors.sidebarText, marginTop: 3, lineHeight: 17 }}>
                {f.body}
              </Txt>
            </View>
          </View>
        ))}
      </View>
    </Gradient>
  );

  const Form = (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.bg }}>
      <Card style={[{ width: '100%', maxWidth: 420 }, shadow.raised]}>
        <Stack gap={spacing.lg}>
          <View>
            <Txt variant="title">Staff sign in</Txt>
            <Txt variant="caption" tone="muted" style={{ marginTop: 4 }}>
              Access is restricted to registered store staff.
            </Txt>
          </View>

          <Input
            label="Username"
            value={username}
            onChangeText={(t) => {
              setUsername(t);
              setError(null);
            }}
            placeholder="admin"
            icon="person-outline"
            autoCapitalize="none"
            autoFocus
            onSubmitEditing={submit}
          />
          <Input
            label="Password"
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setError(null);
            }}
            placeholder="••••••••"
            icon="lock-closed-outline"
            secure
            onSubmitEditing={submit}
            error={error}
          />

          <Btn title="Sign in" icon="log-in-outline" onPress={submit} loading={busy} full size="lg" />

          <View
            style={{
              padding: spacing.md,
              borderRadius: radius.md,
              backgroundColor: colors.surfaceSunken,
              borderWidth: 1,
              borderColor: colors.border,
              gap: spacing.sm,
            }}
          >
            <Txt variant="caption" tone="muted" style={{ letterSpacing: 1 }}>
              DEMO ACCOUNTS — TAP TO FILL
            </Txt>
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
              <Btn
                title="Admin"
                kind="secondary"
                size="sm"
                icon="shield-checkmark-outline"
                onPress={() => {
                  setUsername('admin');
                  setPassword('admin123');
                  setError(null);
                }}
              />
              <Btn
                title="Pharmacist"
                kind="secondary"
                size="sm"
                icon="medkit-outline"
                onPress={() => {
                  setUsername('pharmacist');
                  setPassword('pharma123');
                  setError(null);
                }}
              />
            </View>
            <Txt variant="caption" tone="faint">
              Change these in Staff &amp; access before going live.
            </Txt>
          </View>
        </Stack>
      </Card>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {isDesktop ? (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ flex: 1 }}>{Brand}</View>
          <View style={{ flex: 1 }}>{Form}</View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          {Form}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}
