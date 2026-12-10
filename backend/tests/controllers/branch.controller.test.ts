import http from 'http';
import express from 'express';
import { describe, it, expect, beforeEach, vi } from 'vitest';

let mockAuthUser: { id: string; email: string; role: string } | null = null;

vi.mock('../../src/middleware/auth.middleware', () => ({
  requireAuth: (req: any, res: any, next: any) => {
    if (!mockAuthUser) {
      res.status(401).json({ success: false, error: 'Unauthorized' });
      return;
    }
    req.user = mockAuthUser;
    next();
  },
  optionalAuth: (req: any, _res: any, next: any) => {
    if (mockAuthUser) req.user = mockAuthUser;
    next();
  },
}));

import branchRoutes from '../../src/routes/branch.routes';
import { BranchService } from '../../src/services/branch.service';

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/branches', branchRoutes);
  return app;
}

async function requestJson(
  app: express.Express,
  method: string,
  path: string,
  options: { body?: Record<string, unknown> } = {}
) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  try {
    const res = await fetch(`http://127.0.0.1:${addr.port}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const json = await res.json();
    return { status: res.status, body: json };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('Branch CRUD API (/api/branches) (FR-12.12)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    BranchService.resetInMemoryBranchesForTests();
    mockAuthUser = { id: 'admin-1', email: 'admin@hs.test', role: 'admin' };
  });

  it('GET /api/branches returns seeded branches publicly with name and address', async () => {
    mockAuthUser = null;
    const res = await requestJson(createTestApp(), 'GET', '/api/branches');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(6);
    expect(res.body.data[0]).toHaveProperty('name');
    expect(res.body.data[0]).toHaveProperty('address');
  });

  it('POST /api/branches rejects unauthenticated (401) and non-admin (403) callers', async () => {
    const app = createTestApp();
    mockAuthUser = null;
    const unauth = await requestJson(app, 'POST', '/api/branches', {
      body: { name: 'Cebu Branch', address: '123 Osmena Blvd, Cebu City' },
    });
    expect(unauth.status).toBe(401);

    mockAuthUser = { id: 'broker-1', email: 'broker@hs.test', role: 'broker' };
    const forbidden = await requestJson(app, 'POST', '/api/branches', {
      body: { name: 'Cebu Branch', address: '123 Osmena Blvd, Cebu City' },
    });
    expect(forbidden.status).toBe(403);
  });

  it('POST /api/branches validates required name/address (400) and rejects duplicate name (409)', async () => {
    const app = createTestApp();
    const bad = await requestJson(app, 'POST', '/api/branches', {
      body: { name: '', address: '' },
    });
    expect(bad.status).toBe(400);

    const dup = await requestJson(app, 'POST', '/api/branches', {
      body: { name: 'marikina (main)', address: 'Duplicate Address 123' },
    });
    expect(dup.status).toBe(409);
  });

  it('POST, PATCH, and DELETE /api/branches work for Super Admin and block delete when staff assigned (409)', async () => {
    const app = createTestApp();
    const created = await requestJson(app, 'POST', '/api/branches', {
      body: {
        name: 'Davao Hub',
        address: '88 J.P. Laurel Ave, Bajada, Davao City',
        phone: '+63 917 000 1122',
        email: 'davao@humanshelter.info',
        office_hours: 'Mon–Fri, 9:00 AM – 5:00 PM',
      },
    });
    expect(created.status).toBe(201);
    const branchId = created.body.data.id;

    const updated = await requestJson(app, 'PATCH', `/api/branches/${branchId}`, {
      body: { address: '99 J.P. Laurel Ave, Bajada, Davao City' },
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data.address).toBe('99 J.P. Laurel Ave, Bajada, Davao City');

    vi.spyOn(BranchService, 'getAssignedStaffCount').mockResolvedValueOnce({ brokers: 1, agents: 2 });
    const blockedDelete = await requestJson(app, 'DELETE', `/api/branches/${branchId}`);
    expect(blockedDelete.status).toBe(409);

    vi.spyOn(BranchService, 'getAssignedStaffCount').mockResolvedValueOnce({ brokers: 0, agents: 0 });
    const deleted = await requestJson(app, 'DELETE', `/api/branches/${branchId}`);
    expect(deleted.status).toBe(200);
  });
});
