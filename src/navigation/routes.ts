import { Ionicons } from '@expo/vector-icons';
import { Role } from '../domain/types';
import { ROLE_ROUTES } from '../domain/defaults';
import { RouteName } from '../state/NavContext';

export interface NavItem {
  name: RouteName;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** shown in the bottom bar on phones */
  primary?: boolean;
  group: 'counter' | 'store' | 'admin';
}

export const NAV_ITEMS: NavItem[] = [
  { name: 'dashboard', label: 'Dashboard', icon: 'grid-outline', primary: true, group: 'counter' },
  { name: 'billing', label: 'New bill', icon: 'cart-outline', primary: true, group: 'counter' },
  { name: 'returns', label: 'Returns & exchange', icon: 'swap-horizontal-outline', primary: true, group: 'counter' },
  { name: 'sales', label: 'Bills', icon: 'receipt-outline', group: 'counter' },
  { name: 'patients', label: 'Patients', icon: 'people-outline', primary: true, group: 'counter' },

  { name: 'inventory', label: 'Inventory', icon: 'cube-outline', group: 'store' },
  { name: 'purchase', label: 'Stock entry', icon: 'download-outline', group: 'store' },
  { name: 'alerts', label: 'Expiry & low stock', icon: 'alert-circle-outline', group: 'store' },

  { name: 'reports', label: 'Reports', icon: 'bar-chart-outline', group: 'admin' },
  { name: 'users', label: 'Staff & access', icon: 'shield-checkmark-outline', group: 'admin' },
  { name: 'settings', label: 'Settings', icon: 'settings-outline', group: 'admin' },
];

export const GROUP_LABELS: Record<NavItem['group'], string> = {
  counter: 'Counter',
  store: 'Store',
  admin: 'Management',
};

export function allowedRoute(role: Role, route: RouteName): boolean {
  const allowed = ROLE_ROUTES[role];
  return allowed === '*' || allowed.includes(route);
}

export function navItemsFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((i) => allowedRoute(role, i.name));
}

export const ROUTE_TITLES: Record<RouteName, string> = {
  dashboard: 'Dashboard',
  billing: 'New bill',
  returns: 'Returns & exchange',
  inventory: 'Inventory',
  product: 'Product',
  purchase: 'Stock entry',
  patients: 'Patients',
  patient: 'Patient record',
  sales: 'Bills',
  sale: 'Invoice',
  alerts: 'Expiry & low stock',
  reports: 'Reports',
  users: 'Staff & access',
  settings: 'Settings',
};
