import { Router } from 'express';
import {
  listInventory,
  getInventoryItem,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  tokenizeInventory,
} from '../controllers/inventory.controller';
import { authMiddleware } from '../middleware/auth.middleware';

export const inventoryRouter = Router();

// All inventory routes require authentication
inventoryRouter.use(authMiddleware);

/** GET /api/inventory */
inventoryRouter.get('/', listInventory);

/** POST /api/inventory */
inventoryRouter.post('/', createInventoryItem);

/** GET /api/inventory/:id */
inventoryRouter.get('/:id', getInventoryItem);

/** PUT /api/inventory/:id */
inventoryRouter.put('/:id', updateInventoryItem);

/** DELETE /api/inventory/:id */
inventoryRouter.delete('/:id', deleteInventoryItem);

/** POST /api/inventory/:id/tokenize */
inventoryRouter.post('/:id/tokenize', tokenizeInventory);
