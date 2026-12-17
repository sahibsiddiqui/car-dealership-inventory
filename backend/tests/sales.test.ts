import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/db';
import { PASSWORD, resetDb, sampleVehicle, tokenFor } from './helpers';

// Forward queries to the real test database. Only the rollback test injects a failure.
let mockFailSaleInsert = false;
const mockInsertFailure = jest.fn();

jest.mock('../src/db', () => {
  const db = jest.requireActual<typeof import('../src/db')>('../src/db');
  return {
    prisma: db.prisma.$extends({
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            if (mockFailSaleInsert && String(model) === 'Sale' && operation === 'create') {
              mockInsertFailure();
              throw new Error('Sale insert failed for rollback test');
            }
            return query(args);
          },
        },
      },
    }),
  };
});

const sell = (id: number, token: string, body: object) =>
  request(app).post(`/api/vehicles/${id}/purchase`).set('Authorization', `Bearer ${token}`).send(body);

const history = (token: string) =>
  request(app).get('/api/sales').set('Authorization', `Bearer ${token}`).expect(200);

describe('Sales', () => {
  let staff: string;
  let vehicleId: number;

  beforeEach(async () => {
    await resetDb();
    staff = await tokenFor('USER');
    vehicleId = (await prisma.vehicle.create({ data: sampleVehicle })).id;
  });
  afterAll(() => prisma.$disconnect());

  it('records the seller, customer, quantity, sale time and price at purchase', async () => {
    const seller = await prisma.user.findUniqueOrThrow({ where: { email: 'user@example.com' } });
    const start = Date.now();
    const res = await sell(vehicleId, staff, { quantity: 2, customerName: 'Asha Rao' }).expect(200);
    const end = Date.now();
    expect(res.body).toMatchObject({ id: vehicleId, quantity: sampleVehicle.quantity - 2 });

    await prisma.vehicle.update({ where: { id: vehicleId }, data: { price: 30000 } });
    const { body } = await history(staff);
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({
      vehicleId, staffUserId: seller.id, customerName: 'Asha Rao', quantity: 2,
    });
    expect(Number(body[0].unitPrice)).toBe(sampleVehicle.price);
    const soldAt = Date.parse(body[0].soldAt);
    // Allow database clocks that store whole seconds.
    expect(soldAt).toBeGreaterThanOrEqual(Math.floor(start / 1000) * 1000 - 5000);
    expect(soldAt).toBeLessThanOrEqual(end + 5000);
  });

  it('accepts the existing Purchase button payload and returns the updated vehicle', async () => {
    const res = await sell(vehicleId, staff, { quantity: 1 }).expect(200);
    expect(res.body).toMatchObject({ id: vehicleId, quantity: sampleVehicle.quantity - 1 });
    const { body } = await history(staff);
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({ vehicleId, quantity: 1, customerName: null });
  });

  it('requires login to read history', async () => {
    await request(app).get('/api/sales').expect(401);
  });

  it('shows each seller only their sales and shows managers both sellers', async () => {
    const manager = await tokenFor('ADMIN');
    const email = 'second@example.com';
    await request(app).post('/api/auth/register').send({ email, password: PASSWORD }).expect(201);
    const login = await request(app).post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
    const second = login.body.token;
    await sell(vehicleId, staff, { customerName: 'Asha' }).expect(200);
    await sell(vehicleId, second, { customerName: 'Ravi' }).expect(200);

    const names = async (token: string) =>
      (await history(token)).body.map((row: { customerName: string }) => row.customerName).sort();
    expect(await names(staff)).toEqual(['Asha']);
    expect(await names(second)).toEqual(['Ravi']);
    expect(await names(manager)).toEqual(['Asha', 'Ravi']);
  });

  it('records exactly one winner when two requests compete for the last unit', async () => {
    await prisma.vehicle.update({ where: { id: vehicleId }, data: { quantity: 1 } });
    const customers = ['Asha', 'Ravi'];
    const results = await Promise.all(customers.map(customerName => sell(vehicleId, staff, { customerName })));
    expect(results.map(r => r.status).sort()).toEqual([200, 409]);
    const vehicle = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
    expect(vehicle.quantity).toBe(0);
    const { body } = await history(staff);
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({
      vehicleId, quantity: 1, customerName: customers[results.findIndex(r => r.status === 200)],
    });
  });

  it('rolls back stock when the sale insert fails', async () => {
    mockFailSaleInsert = true;
    try {
      await sell(vehicleId, staff, { quantity: 2, customerName: 'Asha' }).expect(500);
    } finally {
      mockFailSaleInsert = false;
    }
    expect(mockInsertFailure).toHaveBeenCalledTimes(1);
    const vehicle = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
    expect(vehicle.quantity).toBe(sampleVehicle.quantity);
    expect((await history(staff)).body).toEqual([]);
  });
});
