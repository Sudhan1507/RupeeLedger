import type { TransactionType } from '@/types/domain';

export interface DefaultCategorySeed {
  id: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
}

export const LOCAL_DEFAULT_USER_ID = '00000000-0000-4000-8000-000000000001';
export const DEFAULT_APP_SETTINGS_ID = 'default-settings';

/**
 * Deterministic UUIDs for built-in categories so re-seeding is idempotent
 * across devices and offline/online transitions.
 */
export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  // Expense categories (16)
  { id: '10000000-0000-4000-8000-000000000001', name: 'Food', type: 'EXPENSE', icon: 'restaurant-outline', color: '#EF4444' },
  { id: '10000000-0000-4000-8000-000000000002', name: 'Groceries', type: 'EXPENSE', icon: 'cart-outline', color: '#F97316' },
  { id: '10000000-0000-4000-8000-000000000003', name: 'Travel', type: 'EXPENSE', icon: 'airplane-outline', color: '#3B82F6' },
  { id: '10000000-0000-4000-8000-000000000004', name: 'Fuel', type: 'EXPENSE', icon: 'car-outline', color: '#6366F1' },
  { id: '10000000-0000-4000-8000-000000000005', name: 'Shopping', type: 'EXPENSE', icon: 'bag-handle-outline', color: '#EC4899' },
  { id: '10000000-0000-4000-8000-000000000006', name: 'Rent', type: 'EXPENSE', icon: 'home-outline', color: '#8B5CF6' },
  { id: '10000000-0000-4000-8000-000000000007', name: 'Electricity', type: 'EXPENSE', icon: 'flash-outline', color: '#EAB308' },
  { id: '10000000-0000-4000-8000-000000000008', name: 'Water', type: 'EXPENSE', icon: 'water-outline', color: '#06B6D4' },
  { id: '10000000-0000-4000-8000-000000000009', name: 'Internet', type: 'EXPENSE', icon: 'wifi-outline', color: '#0EA5E9' },
  { id: '10000000-0000-4000-8000-000000000010', name: 'Healthcare', type: 'EXPENSE', icon: 'medkit-outline', color: '#DC2626' },
  { id: '10000000-0000-4000-8000-000000000011', name: 'Entertainment', type: 'EXPENSE', icon: 'film-outline', color: '#A855F7' },
  { id: '10000000-0000-4000-8000-000000000012', name: 'Education', type: 'EXPENSE', icon: 'school-outline', color: '#14B8A6' },
  { id: '10000000-0000-4000-8000-000000000013', name: 'Personal care', type: 'EXPENSE', icon: 'sparkles-outline', color: '#F43F5E' },
  { id: '10000000-0000-4000-8000-000000000014', name: 'Subscriptions', type: 'EXPENSE', icon: 'repeat-outline', color: '#64748B' },
  { id: '10000000-0000-4000-8000-000000000015', name: 'Household', type: 'EXPENSE', icon: 'construct-outline', color: '#78716C' },
  { id: '10000000-0000-4000-8000-000000000016', name: 'Other', type: 'EXPENSE', icon: 'ellipsis-horizontal-circle-outline', color: '#94A3B8' },

  // Income categories (7)
  { id: '20000000-0000-4000-8000-000000000001', name: 'Salary', type: 'INCOME', icon: 'briefcase-outline', color: '#10B981' },
  { id: '20000000-0000-4000-8000-000000000002', name: 'Freelance', type: 'INCOME', icon: 'laptop-outline', color: '#059669' },
  { id: '20000000-0000-4000-8000-000000000003', name: 'Business', type: 'INCOME', icon: 'storefront-outline', color: '#0D9488' },
  { id: '20000000-0000-4000-8000-000000000004', name: 'Interest', type: 'INCOME', icon: 'trending-up-outline', color: '#0284C7' },
  { id: '20000000-0000-4000-8000-000000000005', name: 'Investments', type: 'INCOME', icon: 'stats-chart-outline', color: '#2563EB' },
  { id: '20000000-0000-4000-8000-000000000006', name: 'Gifts', type: 'INCOME', icon: 'gift-outline', color: '#DB2777' },
  { id: '20000000-0000-4000-8000-000000000007', name: 'Other', type: 'INCOME', icon: 'cash-outline', color: '#65A30D' },
];
