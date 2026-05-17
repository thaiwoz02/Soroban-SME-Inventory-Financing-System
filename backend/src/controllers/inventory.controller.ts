import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { query } from '../config/database';
import { AppError } from '../middleware/error.middleware';
import { InventoryItem } from '../models/inventory.model';
import { stellarService } from '../services/stellar.service';

const createSchema = z.object({
  name: z.string().min(1).max(200),
  sku: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  quantity: z.number().int().positive(),
  unit_value: z.number().positive(),
});

const updateSchema = createSchema.partial();

const tokenizeSchema = z.object({
  amount: z.number().int().positive(),
});

export async function listInventory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const items = await query<InventoryItem>(
      'SELECT * FROM inventory_items WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.userId]
    );

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function getInventoryItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const [item] = await query<InventoryItem>(
      'SELECT * FROM inventory_items WHERE id = $1 AND user_id = $2',
      [req.params['id'], req.user.userId]
    );

    if (!item) throw new AppError(404, 'Inventory item not found');

    res.json({ item });
  } catch (err) {
    next(err);
  }
}

export async function createInventoryItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const body = createSchema.parse(req.body);
    const total_value = body.quantity * body.unit_value;

    const [item] = await query<InventoryItem>(
      `INSERT INTO inventory_items
         (user_id, name, sku, description, quantity, unit_value, total_value)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        req.user.userId,
        body.name,
        body.sku,
        body.description ?? null,
        body.quantity,
        body.unit_value,
        total_value,
      ]
    );

    if (!item) throw new AppError(500, 'Failed to create inventory item');

    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
}

export async function updateInventoryItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const body = updateSchema.parse(req.body);

    const [existing] = await query<InventoryItem>(
      'SELECT * FROM inventory_items WHERE id = $1 AND user_id = $2',
      [req.params['id'], req.user.userId]
    );
    if (!existing) throw new AppError(404, 'Inventory item not found');

    const quantity = body.quantity ?? existing.quantity;
    const unit_value = body.unit_value ?? existing.unit_value;
    const total_value = quantity * unit_value;

    const [item] = await query<InventoryItem>(
      `UPDATE inventory_items
       SET name = $1, description = $2, quantity = $3, unit_value = $4,
           total_value = $5, updated_at = NOW()
       WHERE id = $6 AND user_id = $7
       RETURNING *`,
      [
        body.name ?? existing.name,
        body.description ?? existing.description,
        quantity,
        unit_value,
        total_value,
        req.params['id'],
        req.user.userId,
      ]
    );

    res.json({ item });
  } catch (err) {
    next(err);
  }
}

export async function deleteInventoryItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const result = await query<InventoryItem>(
      'DELETE FROM inventory_items WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params['id'], req.user.userId]
    );

    if (result.length === 0) throw new AppError(404, 'Inventory item not found');

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function tokenizeInventory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const body = tokenizeSchema.parse(req.body);

    const [item] = await query<InventoryItem>(
      'SELECT * FROM inventory_items WHERE id = $1 AND user_id = $2',
      [req.params['id'], req.user.userId]
    );
    if (!item) throw new AppError(404, 'Inventory item not found');
    if (item.is_tokenized) throw new AppError(409, 'Item already tokenized');

    const txHash = await stellarService.mintInventoryToken(
      req.user.userId,
      item,
      body.amount
    );

    const [updated] = await query<InventoryItem>(
      `UPDATE inventory_items
       SET is_tokenized = true, token_balance = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [body.amount, item.id]
    );

    res.json({ item: updated, tx_hash: txHash });
  } catch (err) {
    next(err);
  }
}
