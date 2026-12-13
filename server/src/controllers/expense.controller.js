import { Expense, CATEGORIES } from '../models/Expense.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/** "2026-03" -> { $gte: 2026-03-01T00:00Z, $lt: 2026-04-01T00:00Z } */
export const monthRange = (month) => {
  const [y, m] = month.split('-').map(Number);
  const start = new Date(0);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCFullYear(y, m - 1, 1);
  const end = new Date(0);
  end.setUTCHours(0, 0, 0, 0);
  end.setUTCFullYear(y, m, 1);
  return { $gte: start, $lt: end };
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Every query is scoped to the logged-in user, so one user can never touch another's data. */
const findOwned = async (id, userId) => {
  const expense = await Expense.findOne({ _id: id, user: userId });
  if (!expense) throw new AppError(404, 'Expense not found');
  return expense;
};

export const listExpenses = asyncHandler(async (req, res) => {
  const { month, category, q, page, limit } = req.validatedQuery;
  const filter = { user: req.user._id };
  if (month) filter.date = monthRange(month);
  if (category) filter.category = category;
  if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' };

  const [items, total] = await Promise.all([
    Expense.find(filter)
      .sort({ date: -1, createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Expense.countDocuments(filter),
  ]);

  res.json({ items, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
});

export const getExpense = asyncHandler(async (req, res) => {
  res.json(await findOwned(req.params.id, req.user._id));
});

export const createExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.create({ ...req.body, user: req.user._id });
  res.status(201).json(expense);
});

export const updateExpense = asyncHandler(async (req, res) => {
  const expense = await findOwned(req.params.id, req.user._id);
  expense.set(req.body);
  await expense.save();
  res.json(expense);
});

export const deleteExpense = asyncHandler(async (req, res) => {
  const { deletedCount } = await Expense.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!deletedCount) throw new AppError(404, 'Expense not found');
  res.status(204).end();
});

/** Totals per category (and overall) for a month, computed in MongoDB with an aggregation. */
export const getSummary = asyncHandler(async (req, res) => {
  const { month } = req.validatedQuery;
  const match = { user: req.user._id };
  if (month) match.date = monthRange(month);

  const rows = await Expense.aggregate([
    { $match: match },
    { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { total: -1, _id: 1 } },
  ]);

  const byCategory = rows.map((r) => ({
    category: r._id,
    total: Math.round(r.total * 100) / 100,
    count: r.count,
  }));
  const total = Math.round(byCategory.reduce((s, r) => s + r.total, 0) * 100) / 100;
  const count = byCategory.reduce((s, r) => s + r.count, 0);

  res.json({ month: month ?? null, total, count, byCategory });
});

export const listCategories = (_req, res) => res.json(CATEGORIES);
