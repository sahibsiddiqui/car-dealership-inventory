/// <reference types="jest" />
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/db';
import { resetDb, sampleVehicle, tokenFor } from './helpers';

describe('GET /api/vehicles/search with a mixed-case make', () => {
  afterAll(() => prisma.$disconnect());

  it('finds Škoda by a partial make regardless of letter case', async () => {
    await resetDb();
    const token = await tokenFor('USER');
    const vehicle = await prisma.vehicle.create({
      data: { ...sampleVehicle, make: 'Škoda', model: 'Octavia' },
    });
    await prisma.vehicle.create({ data: sampleVehicle });

    for (const make of ['Ško', 'ško']) {
      const res = await request(app)
        .get('/api/vehicles/search')
        .query({ make })
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.map((row: { id: number }) => row.id)).toEqual([vehicle.id]);
    }
  });
});
