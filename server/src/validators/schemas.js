import { z } from 'zod';
import mongoose from 'mongoose';
import { CATEGORIES } from '../models/Expense.js';

const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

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
  amount: z.coerce
    .number({ message: 'Amount must be a number' })
    .positive('Amount must be greater than 0')
    .max(10_000_000, 'Amount is too large')
    .transform((n) => Math.round(n * 100) / 100),
  category: z.enum(CATEGORIES, { message: `Category must be one of: ${CATEGORIES.join(', ')}` }),
  date: z.coerce
    .date({ message: 'Enter a valid date' })
    .refine((d) => d <= new Date(Date.now() + 24 * 60 * 60 * 1000), 'Date cannot be in the future'),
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
