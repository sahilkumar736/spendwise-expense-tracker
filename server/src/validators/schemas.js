import { z } from 'zod';
import mongoose from 'mongoose';
import { CATEGORIES } from '../models/Expense.js';

const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

const roundToCents = (amount) => {
  const [coefficient, exponent = '0'] = amount.toString().split('e');
  const [whole, fraction = ''] = coefficient.split('.');
  const decimalPlaces = fraction.length - Number(exponent);
  const centShift = 2 - decimalPlaces;
  const digits = BigInt(`${whole}${fraction}`);

  if (centShift >= 0) return Number(digits * 10n ** BigInt(centShift)) / 100;

  const divisor = 10n ** BigInt(-centShift);
  const cents = digits / divisor + (digits % divisor * 2n >= divisor ? 1n : 0n);
  return Number(cents) / 100;
};

const isValidDate = (value) => {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const expenseFields = {
  title: z.string().trim().min(1, 'Title is required').max(100),
  amount: z.union([
    z.number(),
    z.string().trim().regex(/^-?(?:\d+\.?\d*|\.\d+)$/, 'Amount must be a number'),
  ])
    .transform(Number)
    .pipe(
      z.number({ message: 'Amount must be a number' })
        .positive('Amount must be greater than 0')
        .max(10_000_000, 'Amount is too large')
        .transform(roundToCents)
    ),
  category: z.enum(CATEGORIES, { message: `Category must be one of: ${CATEGORIES.join(', ')}` }),
  date: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date')
    .refine(isValidDate, 'Enter a valid date')
    // Compare against the latest calendar date anywhere on Earth (UTC+14) so users ahead of UTC can log "today".
    .refine((value) => value <= new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10), 'Date cannot be in the future')
    .transform((value) => new Date(`${value}T00:00:00.000Z`)),
  note: z.string().trim().max(500).optional().default(''),
};

export const createExpenseSchema = z.object(expenseFields);

// For PATCH every field is optional, but at least one must be present.
export const updateExpenseSchema = z
  .object({
    ...expenseFields,
    note: z.string().trim().max(500).optional(),
  })
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, 'Provide at least one field to update');

export const listQuerySchema = z.object({
  month: z.string().regex(monthRegex, 'month must be in YYYY-MM format').optional(),
  category: z.enum(CATEGORIES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const summaryQuerySchema = z.object({
  month: z.string().regex(monthRegex, 'month must be in YYYY-MM format').optional(),
});

export const objectIdParam = z.object({
  id: z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid expense id'),
});
