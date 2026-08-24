import React from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { DbProvider, useDb } from './src/state/DbContext';
import { AuthProvider, useAuth } from './src/state/AuthContext';
import { NavProvider } from './src/state/NavContext';
import { CartProvider } from './src/state/CartContext';
import { ToastProvider } from './src/components/molecules/Toast';
import { AppShell } from './src/navigation/AppShell';
import { Router } from './src/navigation/Router';
import { LoginScreen } from './src/screens/LoginScreen';
import { Loader, EmptyState } from './src/components/molecules/EmptyState';
import { Gradient, Glow } from './src/components/atoms/Gradient';
import { Txt } from './src/components/atoms/Txt';
import { Ionicons } from '@expo/vector-icons';
import { glow, radius, spacing } from './src/theme/tokens';

/**
 * Medico — pharmacy management.
 *
 * Provider order matters: theme → database → auth → navigation → cart → toasts.
 * Everything below `Gate` is only reachable by an authenticated staff member.
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <DbProvider>
          <AuthProvider>
            <NavProvider>
              <CartProvider>
                <ToastProvider>
                  <Gate />
                </ToastProvider>
              </CartProvider>
            </NavProvider>
          </AuthProvider>
        </DbProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Gate() {
  const { colors, scheme } = useTheme();
  const { ready, error } = useDb();
  const { user, booting } = useAuth();

  const statusBar = <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        {statusBar}
        <EmptyState icon="warning-outline" title="Could not open the local database" message={error} />
      </View>
    );
  }

  if (!ready || booting) {
    return (
      <Gradient name="hero" direction="vertical" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg }}>
        {statusBar}
        <Glow color={colors.brand} size={420} opacity={0.28} />
        <Gradient
          name="brand"
          style={[
            { width: 64, height: 64, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center' },
            glow(colors.brand, 0.6),
          ]}
        >
          <Ionicons name="medkit" size={34} color="#fff" />
        </Gradient>
        <Txt variant="heading" style={{ color: '#fff' }}>
          Medico
        </Txt>
        <Loader label="Loading your store…" />
      </Gradient>
    );
  }

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        {statusBar}
        <LoginScreen />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {statusBar}
      <AppShell>
        <Router />
      </AppShell>
    </View>
  );
}
