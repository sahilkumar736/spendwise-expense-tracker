import { Router } from 'express';
import * as c from '../controllers/expense.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import {
  createExpenseSchema,
  updateExpenseSchema,
  listQuerySchema,
  summaryQuerySchema,
  objectIdParam,
} from '../validators/schemas.js';

const router = Router();

router.get('/categories', c.listCategories);

router.use(requireAuth);

// /summary must be declared before /:id so it isn't treated as an id.
router.get('/summary', validate(summaryQuerySchema, 'query'), c.getSummary);
router
  .route('/')
  .get(validate(listQuerySchema, 'query'), c.listExpenses)
  .post(validate(createExpenseSchema), c.createExpense);
router
  .route('/:id')
  .all(validate(objectIdParam, 'params'))
  .get(c.getExpense)
  .patch(validate(updateExpenseSchema), c.updateExpense)
  .delete(c.deleteExpense);

export default router;
