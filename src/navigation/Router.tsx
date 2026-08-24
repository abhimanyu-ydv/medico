import React from 'react';
import { useAuth } from '../state/AuthContext';
import { useNav } from '../state/NavContext';
import { allowedRoute } from './routes';
import { EmptyState } from '../components/molecules/EmptyState';
import { Screen } from '../components/molecules/Screen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { BillingScreen } from '../screens/BillingScreen';
import { ReturnsScreen } from '../screens/ReturnsScreen';
import { InventoryScreen } from '../screens/InventoryScreen';
import { ProductScreen } from '../screens/ProductScreen';
import { PurchaseScreen } from '../screens/PurchaseScreen';
import { PatientsScreen } from '../screens/PatientsScreen';
import { PatientDetailScreen } from '../screens/PatientDetailScreen';
import { SalesScreen } from '../screens/SalesScreen';
import { SaleDetailScreen } from '../screens/SaleDetailScreen';
import { AlertsScreen } from '../screens/AlertsScreen';
import { ReportsScreen } from '../screens/ReportsScreen';
import { UsersScreen } from '../screens/UsersScreen';
import { SettingsScreen } from '../screens/SettingsScreen';

/** Maps the current route to a screen, enforcing role permissions. */
export function Router() {
  const { route, go } = useNav();
  const { user } = useAuth();

  if (user && !allowedRoute(user.role, route.name)) {
    return (
      <Screen title="Not available">
        <EmptyState
          icon="lock-closed-outline"
          title="You don't have access to this section"
          message={`Your role (${user.role}) cannot open “${route.name}”. Ask an admin if you need it.`}
          actionLabel="Back to dashboard"
          onAction={() => go('dashboard')}
        />
      </Screen>
    );
  }

  switch (route.name) {
    case 'dashboard':
      return <DashboardScreen />;
    case 'billing':
      return <BillingScreen />;
    case 'returns':
      return <ReturnsScreen />;
    case 'inventory':
      return <InventoryScreen />;
    case 'product':
      // key remounts the editor when switching between products
      return <ProductScreen key={String(route.params?.id ?? 'new')} />;
    case 'purchase':
      return <PurchaseScreen />;
    case 'patients':
      return <PatientsScreen />;
    case 'patient':
      return <PatientDetailScreen key={String(route.params?.id ?? '')} />;
    case 'sales':
      return <SalesScreen />;
    case 'sale':
      return <SaleDetailScreen key={String(route.params?.id ?? '')} />;
    case 'alerts':
      return <AlertsScreen />;
    case 'reports':
      return <ReportsScreen />;
    case 'users':
      return <UsersScreen />;
    case 'settings':
      return <SettingsScreen />;
    default:
      return <DashboardScreen />;
  }
}
