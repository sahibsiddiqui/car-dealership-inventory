
import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth';
import {
  vehicleInputSchema,
  searchQuerySchema,
  vehicleUpdateSchema,
  purchaseSchema,
  restockSchema,
} from '../schemas';
import * as vehicleService from '../services/vehicleService';
import { asyncHandler } from '../utils/asyncHandler';
import { validate } from '../utils/validate';
import { parseId } from '../utils/parseId';

export const vehiclesRouter = Router();

vehiclesRouter.use(authenticate);

vehiclesRouter.post(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = validate(vehicleInputSchema, req.body);
    res.status(201).json(await vehicleService.createVehicle(data));
  }),
);

vehiclesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(await vehicleService.listVehicles());
  }),
);

vehiclesRouter.get(
  '/search',
  asyncHandler(async (req, res) => {
    const filters = validate(searchQuerySchema, req.query);
    res.json(await vehicleService.searchVehicles(filters));
  }),
);

vehiclesRouter.put(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const data = validate(vehicleUpdateSchema, req.body);
    res.json(await vehicleService.updateVehicle(id, data));
  }),
);

vehiclesRouter.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    await vehicleService.deleteVehicle(id);
    res.status(204).send();
  }),
);

vehiclesRouter.post(
  '/:id/purchase',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { quantity } = validate(purchaseSchema, req.body ?? {});
    res.json(await vehicleService.purchaseVehicle(id, quantity));
  }),
);

vehiclesRouter.post(
  '/:id/restock',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { quantity } = validate(restockSchema, req.body);
    res.json(await vehicleService.restockVehicle(id, quantity));
  }),
);
