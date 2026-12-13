/**
 * Fills the database with a demo user and ~3 months of sample expenses.
 *   npm run seed
 * Re-running it resets the demo user's expenses; other users are untouched.
 */
import { config } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { User } from './models/User.js';
import { Expense } from './models/Expense.js';

export const DEMO_USER = { name: 'Demo User', email: 'demo@spendwise.test', password: 'demo12345' };

const templates = [
  ['Weekly groceries', 'Food', 1100, 1600],
  ['Lunch with team', 'Food', 300, 700],
  ['Metro card top-up', 'Transport', 500, 500],
  ['Cab to airport', 'Transport', 650, 900],
  ['Rent', 'Housing', 18000, 18000],
  ['Electricity bill', 'Utilities', 1400, 2100],
  ['Mobile & internet', 'Utilities', 999, 999],
  ['Pharmacy', 'Health', 250, 800],
  ['Movie night', 'Entertainment', 450, 900],
  ['New headphones', 'Shopping', 2500, 4000],
  ['Online course', 'Education', 1200, 1200],
];

// Small deterministic PRNG so the demo data is the same on every machine.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function sampleExpenses(userId) {
  const now = new Date();
  const expenses = [];
  for (let back = 2; back >= 0; back--) {
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth() - back;
    const lastDay = back === 0 ? now.getUTCDate() : new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    for (const [title, category, min, max] of templates) {
      if (category !== 'Housing' && category !== 'Utilities' && rand() < 0.35) continue;
      const day = category === 'Housing' ? 1 : 1 + Math.floor(rand() * lastDay);
      expenses.push({
        user: userId,
        title,
        category,
        amount: Math.round((min + rand() * (max - min)) * 100) / 100,
        date: new Date(Date.UTC(y, m, day)),
        note: category === 'Housing' ? 'Monthly rent' : '',
      });
    }
  }
  return expenses;
}

async function run() {
  await connectDB(config.mongoUri);
  let user = await User.findOne({ email: DEMO_USER.email });
  if (!user) user = await User.create(DEMO_USER);
  await Expense.deleteMany({ user: user._id });
  const inserted = await Expense.insertMany(sampleExpenses(user._id));
  console.log(`Seeded ${inserted.length} expenses for ${DEMO_USER.email} (password: ${DEMO_USER.password})`);
  await disconnectDB();
}

run().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
