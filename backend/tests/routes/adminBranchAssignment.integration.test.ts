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
  invalidateAuthCache: vi.fn(),
}));

import adminRoutes from '../../src/routes/admin.routes';
import { BranchService } from '../../src/services/branch.service';

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/admin', adminRoutes);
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

describe('PATCH /api/admin/users/:id/branch (FR-12.13)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    BranchService.resetInMemoryBranchesForTests();
    mockAuthUser = { id: 'admin-1', email: 'admin@hs.test', role: 'admin' };
  });

  it('rejects unauthenticated (401) and non-admin (403) callers', async () => {
    const app = createTestApp();
    mockAuthUser = null;
    const unauth = await requestJson(app, 'PATCH', '/api/admin/users/broker-1/branch', {
      body: { branchId: 'branch-pampanga', reason: 'Relocated to Pampanga office' },
    });
    expect(unauth.status).toBe(401);

    mockAuthUser = { id: 'broker-1', email: 'broker@hs.test', role: 'broker' };
    const forbidden = await requestJson(app, 'PATCH', '/api/admin/users/broker-1/branch', {
      body: { branchId: 'branch-pampanga', reason: 'Relocated to Pampanga office' },
    });
    expect(forbidden.status).toBe(403);
  });

  it('rejects short reason (< 5 chars) with 400 and unknown branchId with 404', async () => {
    const app = createTestApp();
    const shortReason = await requestJson(app, 'PATCH', '/api/admin/users/broker-1/branch', {
      body: { branchId: 'branch-pampanga', reason: 'no' },
    });
    expect(shortReason.status).toBe(400);

    const missingBranch = await requestJson(app, 'PATCH', '/api/admin/users/broker-1/branch', {
      body: { branchId: 'branch-does-not-exist', reason: 'Relocated to new office' },
    });
    expect(missingBranch.status).toBe(404);
  });

  it('moves broker to target branch and returns branch details + movedAgentCount', async () => {
    const app = createTestApp();
    const singleMove = await requestJson(app, 'PATCH', '/api/admin/users/broker-1/branch', {
      body: {
        branchId: 'branch-pampanga',
        reason: 'Assigned to lead Pampanga branch',
        moveSupervisedAgents: false,
      },
    });
    expect(singleMove.status).toBe(200);
    expect(singleMove.body.success).toBe(true);
    expect(singleMove.body.data.branch.name).toBe('Pampanga');
    expect(singleMove.body.data.branch.address).toContain('Pampanga');
    expect(singleMove.body.data.movedAgentCount).toBe(0);
  });
});
