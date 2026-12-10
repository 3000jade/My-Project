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
}));

import salesAdminRoutes from '../../src/routes/salesAdmin.routes';
import { SalesAdminService } from '../../src/services/salesAdmin.service';

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/sales-admin', salesAdminRoutes);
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

describe('Sales Admin Portal HTTP Integration (FR-10.1 – FR-10.5)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockAuthUser = { id: 'sa-1', email: 'sa@hs.test', role: 'sales_admin' };
  });

  it('rejects unauthenticated requests with 401 and non-sales-admin roles with 403', async () => {
    const app = createTestApp();

    mockAuthUser = null;
    const unauth = await requestJson(app, 'GET', '/api/sales-admin/overview');
    expect(unauth.status).toBe(401);

    mockAuthUser = { id: 'client-1', email: 'client@hs.test', role: 'client' };
    const clientRes = await requestJson(app, 'GET', '/api/sales-admin/overview');
    expect(clientRes.status).toBe(403);

    mockAuthUser = { id: 'agent-1', email: 'agent@hs.test', role: 'agent' };
    const agentRes = await requestJson(app, 'GET', '/api/sales-admin/transactions');
    expect(agentRes.status).toBe(403);
  });

  it('GET /api/sales-admin/overview returns summary counts (FR-10.1)', async () => {
    vi.spyOn(SalesAdminService, 'getOverviewDashboard').mockResolvedValue({
      pendingReviewCount: 4,
      approvedCount: 12,
      needsRevisionCount: 1,
      rejectedCount: 2,
      totalTransactions: 19,
    } as any);

    const res = await requestJson(createTestApp(), 'GET', '/api/sales-admin/overview');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.pendingReviewCount).toBe(4);
  });

  it('GET /api/sales-admin/transactions/:id returns 404 when not found (FR-10.2)', async () => {
    vi.spyOn(SalesAdminService, 'getTransactionById').mockResolvedValue(null);

    const res = await requestJson(createTestApp(), 'GET', '/api/sales-admin/transactions/missing-id');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('PATCH /api/sales-admin/transactions/:id/review requires 5+ char note for rejected or needs_revision (FR-10.2)', async () => {
    const app = createTestApp();

    const shortReject = await requestJson(app, 'PATCH', '/api/sales-admin/transactions/tx-1/review', {
      body: { decision: 'rejected', note: 'no' },
    });
    expect(shortReject.status).toBe(400);

    const shortRevision = await requestJson(app, 'PATCH', '/api/sales-admin/transactions/tx-1/review', {
      body: { decision: 'needs_revision', note: 'bad' },
    });
    expect(shortRevision.status).toBe(400);
  });

  it('PATCH /api/sales-admin/transactions/:id/review approves reservation with valid payload (FR-10.2)', async () => {
    const spy = vi.spyOn(SalesAdminService, 'reviewTransaction').mockResolvedValue({
      id: 'tx-1',
      review_status: 'approved',
    } as any);

    const res = await requestJson(createTestApp(), 'PATCH', '/api/sales-admin/transactions/tx-1/review', {
      body: { decision: 'approved', note: '' },
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.review_status).toBe('approved');
    expect(spy).toHaveBeenCalledWith(
      'tx-1',
      expect.objectContaining({ id: 'sa-1' }),
      expect.objectContaining({ decision: 'approved' })
    );
  });

  it('GET /api/sales-admin/analytics and /reports return filtered data (FR-10.3, FR-10.4)', async () => {
    vi.spyOn(SalesAdminService, 'getAnalyticsScale').mockResolvedValue({ period: 'quarterly', points: [] } as any);
    vi.spyOn(SalesAdminService, 'getReportData').mockResolvedValue({ reportType: 'monthly_summary', rows: [] } as any);

    const app = createTestApp();
    const analytics = await requestJson(app, 'GET', '/api/sales-admin/analytics?period=quarterly');
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.period).toBe('quarterly');

    const reports = await requestJson(app, 'GET', '/api/sales-admin/reports?reportType=monthly_summary&status=approved');
    expect(reports.status).toBe(200);
    expect(reports.body.data.reportType).toBe('monthly_summary');
  });
});

