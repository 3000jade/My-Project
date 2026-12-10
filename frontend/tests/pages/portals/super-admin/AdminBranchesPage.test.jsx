import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminBranchesPage from '@/pages/portals/super-admin/AdminBranchesPage';
import { branchService } from '@/services/branchService';

vi.mock('@/services/branchService', () => ({
  branchService: {
    listBranches: vi.fn(),
    createBranch: vi.fn(),
    updateBranch: vi.fn(),
    deleteBranch: vi.fn(),
  },
}));

describe('AdminBranchesPage (FR-12.12, UX-0.5, UX-0.6, UX-12.5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading skeletons while branches are fetching (UX-0.6)', () => {
    branchService.listBranches.mockImplementation(() => new Promise(() => {}));
    const { container } = render(
      <MemoryRouter>
        <AdminBranchesPage />
      </MemoryRouter>
    );
    expect(container.querySelectorAll('.skeleton-shimmer').length).toBeGreaterThan(0);
  });

  it('renders empty state with Create Branch action when zero branches exist (UX-0.6)', async () => {
    branchService.listBranches.mockResolvedValue([]);
    render(
      <MemoryRouter>
        <AdminBranchesPage />
      </MemoryRouter>
    );
    expect(await screen.findByText(/no office branches yet/i)).toBeInTheDocument();
  });

  it('renders error alert with Retry button on API failure (UX-0.6)', async () => {
    branchService.listBranches.mockRejectedValueOnce(new Error('Failed to load branches'));
    render(
      <MemoryRouter>
        <AdminBranchesPage />
      </MemoryRouter>
    );
    expect(await screen.findByText(/failed to load branches/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('creates a new branch via Add Branch modal and requires confirmation before deleting (UX-0.5, FR-12.12)', async () => {
    branchService.listBranches.mockResolvedValue([
      {
        id: 'b-1',
        name: 'Marikina (Main)',
        address: '26 Domitilla St., Marikina City',
        phone: '+63 917 320 6778',
        email: 'marikina@humanshelter.info',
        office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
        is_active: true,
        broker_count: 1,
        agent_count: 3,
      },
    ]);
    branchService.createBranch.mockResolvedValue({
      id: 'b-2',
      name: 'Cebu Hub',
      address: '88 Osmena Blvd, Cebu City',
      is_active: true,
      broker_count: 0,
      agent_count: 0,
    });

    render(
      <MemoryRouter>
        <AdminBranchesPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Marikina (Main)')).toBeInTheDocument();
    expect(screen.getByText('26 Domitilla St., Marikina City')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add branch/i }));
    fireEvent.change(await screen.findByLabelText(/branch name/i), { target: { value: 'Cebu Hub' } });
    fireEvent.change(screen.getByLabelText(/street address/i), { target: { value: '88 Osmena Blvd, Cebu City' } });
    fireEvent.click(screen.getByRole('button', { name: /save branch/i }));

    await waitFor(() => {
      expect(branchService.createBranch).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Cebu Hub',
          address: '88 Osmena Blvd, Cebu City',
        })
      );
    });

    // Clicking Delete opens confirmation dialog instead of deleting immediately
    const deleteBtn = screen.getByRole('button', { name: /delete marikina/i });
    fireEvent.click(deleteBtn);
    expect(branchService.deleteBranch).not.toHaveBeenCalled();
    expect(await screen.findByText(/permanently delete this branch/i)).toBeInTheDocument();
  });
});
