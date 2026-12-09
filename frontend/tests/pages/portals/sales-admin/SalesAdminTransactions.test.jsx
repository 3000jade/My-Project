import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SalesAdminTransactions from '@/pages/portals/sales-admin/SalesAdminTransactions';
import { salesAdminService } from '@/services/salesAdminService';

vi.mock('@/services/salesAdminService', () => ({
  formatPhpCurrency: (val) => `₱${Number(val || 0).toLocaleString()}`,
  salesAdminService: {
    listTransactions: vi.fn(),
    reviewTransaction: vi.fn(),
  },
}));

describe('SalesAdminTransactions & ReservationReviewSheet (UX-0.6, UX-10.1, UX-10.2, UX-10.3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading skeletons while transactions are fetching (UX-0.6, UX-10.3)', () => {
    salesAdminService.listTransactions.mockImplementation(() => new Promise(() => {}));
    const { container } = render(
      <MemoryRouter>
        <SalesAdminTransactions />
      </MemoryRouter>
    );
    expect(container.querySelectorAll('.skeleton-shimmer').length).toBeGreaterThan(0);
  });

  it('renders empty state when zero transactions exist (UX-0.6)', async () => {
    salesAdminService.listTransactions.mockResolvedValue([]);
    render(
      <MemoryRouter>
        <SalesAdminTransactions />
      </MemoryRouter>
    );
    expect(await screen.findByText(/no reservation/i)).toBeInTheDocument();
  });

  it('renders error alert with Retry button on API failure (UX-0.6)', async () => {
    salesAdminService.listTransactions.mockRejectedValueOnce(new Error('Network down'));
    render(
      <MemoryRouter>
        <SalesAdminTransactions />
      </MemoryRouter>
    );
    expect(await screen.findByText(/network down/i)).toBeInTheDocument();
    const retryBtn = screen.getByRole('button', { name: /retry/i });
    expect(retryBtn).toBeInTheDocument();
  });

  it('requires a 5+ character reason before Request Changes or Reject in ReservationReviewSheet (UX-10.2)', async () => {
    salesAdminService.listTransactions.mockResolvedValue([
      {
        id: 'tx-101',
        reservation_ref: 'RES-101',
        review_status: 'pending_review',
        property_title: 'Spruce Residence',
        client_name: 'Maria Santos',
        agent_name: 'Juan Agent',
        reservation_fee: 50000,
        created_at: '2026-12-09T10:00:00.000Z',
      },
    ]);

    render(
      <MemoryRouter>
        <SalesAdminTransactions />
      </MemoryRouter>
    );

    const reviewBtn = await screen.findByRole('button', { name: /review/i });
    fireEvent.click(reviewBtn);

    const requestRevisionBtn = await screen.findByRole('button', { name: /request revision/i });
    fireEvent.click(requestRevisionBtn);

    await waitFor(() => {
      expect(screen.getByText(/at least 5 characters/i)).toBeInTheDocument();
    });
    expect(salesAdminService.reviewTransaction).not.toHaveBeenCalled();
  });
});
