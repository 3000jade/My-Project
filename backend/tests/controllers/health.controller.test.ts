import http from 'http';
import express from 'express';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import healthRoutes from '../../src/routes/health.routes';
import { HealthService } from '../../src/services/health.service';

function createTestApp() {
  const app = express();
  app.use('/api/health', healthRoutes);
  return app;
}

async function getHealth(app: express.Express) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  try {
    const res = await fetch(`http://127.0.0.1:${addr.port}/api/health`);
    const json = await res.json();
    return { status: res.status, body: json };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('GET /api/health (FR-13.3)', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('returns 200 with UP status, uptime, timestamp, and environment', async () => {
    const { status, body } = await getHealth(createTestApp());
    expect(status).toBe(200);
    expect(body.status).toBe('success');
    expect(body.data.status).toBe('UP');
    expect(typeof body.data.uptime).toBe('number');
    expect(typeof body.data.timestamp).toBe('string');
  });

  it('returns mocked degraded/maintenance payload from HealthService when overridden', async () => {
    vi.spyOn(HealthService, 'getHealthStatus').mockReturnValue({
      status: 'DEGRADED',
      uptime: 12,
      timestamp: '2026-12-10T00:00:00.000Z',
      environment: 'test',
      memoryUsage: process.memoryUsage(),
    });

    const { status, body } = await getHealth(createTestApp());
    expect(status).toBe(200);
    expect(body.data.status).toBe('DEGRADED');
  });
});

