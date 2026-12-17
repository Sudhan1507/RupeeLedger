import { z } from 'zod';

export const CATEGORY_ICON_OPTIONS = [
  'restaurant-outline',
  'cart-outline',
  'airplane-outline',
  'car-outline',
  'bag-handle-outline',
  'home-outline',
  'flash-outline',
  'water-outline',
  'wifi-outline',
  'medkit-outline',
  'film-outline',
  'school-outline',
  'sparkles-outline',
  'repeat-outline',
  'construct-outline',
  'briefcase-outline',
  'laptop-outline',
  'storefront-outline',
  'trending-up-outline',
  'stats-chart-outline',
  'gift-outline',
  'cash-outline',
  'fitness-outline',
  'cafe-outline',
  'paw-outline',
  'shirt-outline',
  'phone-portrait-outline',
  'ellipsis-horizontal-circle-outline',
] as const;

export const CATEGORY_COLOR_OPTIONS = [
  '#EF4444',
  '#F97316',
  '#EAB308',
  '#10B981',
  '#059669',
  '#0D9488',
  '#06B6D4',
  '#0EA5E9',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#A855F7',
  '#EC4899',
  '#F43F5E',
  '#64748B',
] as const;

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Category name is required')
    .max(40, 'Category name must be 40 characters or less'),
  type: z.enum(['INCOME', 'EXPENSE']),
  icon: z.string().min(1, 'Select an icon'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
