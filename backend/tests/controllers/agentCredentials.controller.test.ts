import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AgentCredentialsController } from '../../src/controllers/agentCredentials.controller';
import { AgentCredentialsService } from '../../src/services/agentCredentials.service';

describe('AgentCredentialsController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockResponse = () => {
    const res: any = {};
    res.statusCode = 200;
    res.status = vi.fn().mockImplementation((code) => {
      res.statusCode = code;
      return res;
    });
    res.json = vi.fn().mockImplementation((body) => {
      res.body = body;
      return res;
    });
    res.setHeader = vi.fn();
    res.send = vi.fn().mockImplementation((data) => {
      res.body = data;
      return res;
    });
    return res;
  };

  describe('uploadCredential', () => {
    it('returns 400 if no file is provided', async () => {
      const req: any = {
        body: { token: 'sample-token', kind: 'prc' },
        file: undefined,
      };
      const res = mockResponse();

      await AgentCredentialsController.uploadCredential(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.stringMatching(/file is required/i),
        })
      );
    });

    it('returns 400/401 when service rejects upload for invalid token', async () => {
      const req: any = {
        body: { token: 'invalid-token', kind: 'prc' },
        file: {
          originalname: 'test.pdf',
          mimetype: 'application/pdf',
          size: 100,
          buffer: Buffer.from('%PDF-1.4'),
        },
      };
      const res = mockResponse();

      vi.spyOn(AgentCredentialsService, 'uploadCredential').mockRejectedValue(
        new Error('Invitation token has expired')
      );

      await AgentCredentialsController.uploadCredential(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.stringMatching(/expired/i),
        })
      );
    });

    it('returns 201 with document metadata and internal view URL on success', async () => {
      const req: any = {
        body: { token: 'valid-token', kind: 'prc' },
        file: {
          originalname: 'license.pdf',
          mimetype: 'application/pdf',
          size: 200,
          buffer: Buffer.from('%PDF-1.4'),
        },
      };
      const res = mockResponse();

      vi.spyOn(AgentCredentialsService, 'uploadCredential').mockResolvedValue({
        id: 'doc-uuid-123',
        name: 'license.pdf',
        kind: 'prc',
        mimeType: 'application/pdf',
        size: 200,
        viewUrl: '/api/agent-credentials/doc-uuid-123/content',
      });

      await AgentCredentialsController.uploadCredential(req, res);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          document: expect.objectContaining({
            id: 'doc-uuid-123',
            viewUrl: '/api/agent-credentials/doc-uuid-123/content',
          }),
        })
      );
    });

    it('uses authenticatedUser.id as agentId when an authenticated broker uploads own license', async () => {
      const req: any = {
        user: { id: 'broker-1', role: 'broker' },
        body: { kind: 'prc' },
        file: {
          originalname: 'broker-prc.pdf',
          mimetype: 'application/pdf',
          size: 256,
          buffer: Buffer.from('%PDF-1.4'),
        },
      };
      const res = mockResponse();

      const spy = vi.spyOn(AgentCredentialsService, 'uploadCredential').mockResolvedValue({
        id: 'doc-broker-1',
        name: 'broker-prc.pdf',
        kind: 'prc',
        mimeType: 'application/pdf',
        size: 256,
        viewUrl: '/api/agent-credentials/doc-broker-1/content',
      });

      await AgentCredentialsController.uploadCredential(req, res);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          agentId: 'broker-1',
          kind: 'prc',
        })
      );
    });
  });

  describe('getDocumentContent', () => {
    it('returns 404 if document is not found', async () => {
      const req: any = {
        params: { documentId: 'unknown-id' },
        user: { id: 'broker-1', role: 'broker' },
        query: {},
      };
      const res = mockResponse();

      vi.spyOn(AgentCredentialsService, 'getDocumentContentStream').mockRejectedValue(
        new Error('Document not found')
      );

      await AgentCredentialsController.getDocumentContent(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('returns 403 if user is not authorized to read document', async () => {
      const req: any = {
        params: { documentId: 'doc-123' },
        user: { id: 'other-agent', role: 'agent' },
        query: {},
      };
      const res = mockResponse();

      vi.spyOn(AgentCredentialsService, 'getDocumentContentStream').mockRejectedValue(
        new Error('Access denied: Unauthorized agent')
      );

      await AgentCredentialsController.getDocumentContent(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
    });
  });
});
