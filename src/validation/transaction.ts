import { z } from 'zod';

import { rupeesToPaise } from '@/utils/currency';

export const PAYMENT_METHODS = [
  { value: 'UPI', label: 'UPI', icon: 'phone-portrait-outline' },
  { value: 'CASH', label: 'Cash', icon: 'cash-outline' },
  { value: 'DEBIT_CARD', label: 'Debit Card', icon: 'card-outline' },
  { value: 'CREDIT_CARD', label: 'Credit Card', icon: 'card-outline' },
  { value: 'NET_BANKING', label: 'Net Banking', icon: 'business-outline' },
  { value: 'WALLET', label: 'Wallet', icon: 'wallet-outline' },
  { value: 'OTHER', label: 'Other', icon: 'ellipsis-horizontal-outline' },
] as const;

export const transactionFormSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  amount: z
    .string()
    .trim()
    .min(1, 'Amount is required')
    .refine(
      (val) => {
        try {
          const paise = rupeesToPaise(val);
          return paise > 0;
        } catch {
          return false;
        }
      },
      { message: 'Enter a valid amount greater than ₹0 (max 2 decimals)' },
    ),
  categoryId: z.string().min(1, 'Please select a category'),
  transactionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  transactionTime: z
    .string()
    .regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Use HH:mm format')
    .optional()
    .or(z.literal('')),
  paymentMethod: z
    .enum([
      'UPI',
      'CASH',
      'DEBIT_CARD',
      'CREDIT_CARD',
      'NET_BANKING',
      'WALLET',
      'OTHER',
    ])
    .optional()
    .nullable(),
  description: z.string().max(160, 'Description must be 160 characters or less').optional().or(z.literal('')),
  notes: z.string().max(500, 'Notes must be 500 characters or less').optional().or(z.literal('')),
});

export type TransactionFormValues = z.infer<typeof transactionFormSchema>;
