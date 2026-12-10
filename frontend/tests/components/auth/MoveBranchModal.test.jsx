import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MoveBranchModal from '@/components/auth/MoveBranchModal';
import { branchService } from '@/services/branchService';

vi.mock('@/services/branchService', () => ({
  branchService: {
    moveUserBranch: vi.fn(),
  },
}));

const BRANCHES = [
  { id: 'b-1', name: 'Marikina (Main)', address: '26 Domitilla St., Marikina City' },
  { id: 'b-2', name: 'Pampanga', address: 'MacArthur Highway, San Fernando, Pampanga' },
];

describe('MoveBranchModal (FR-12.13, UX-0.5, UX-12.5)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('disables Confirm until branch and 5+ char reason are provided, and shows cascade checkbox for brokers', async () => {
    branchService.moveUserBranch.mockResolvedValue({
      userId: 'broker-1',
      branch: BRANCHES[1],
      movedAgentCount: 2,
    });
    const onMoved = vi.fn();

    render(
      <MoveBranchModal
        isOpen
        user={{ id: 'broker-1', fullName: 'Alex Broker', role: 'broker', branch_name: 'Marikina (Main)' }}
        branches={BRANCHES}
        onClose={vi.fn()}
        onMoved={onMoved}
      />
    );

    const confirmBtn = screen.getByRole('button', { name: /move branch/i });
    expect(confirmBtn).toBeDisabled();

    // Cascade checkbox is visible for brokers
    const cascadeCheckbox = screen.getByLabelText(/also move supervised agents/i);
    expect(cascadeCheckbox).toBeInTheDocument();

    // Short reason keeps button disabled
    const reasonInput = screen.getByLabelText(/reason for branch move/i);
    fireEvent.change(reasonInput, { target: { value: 'hi' } });
    expect(confirmBtn).toBeDisabled();

    // Select new branch and enter valid reason
    fireEvent.change(screen.getByLabelText(/new office branch/i), { target: { value: 'b-2' } });
    fireEvent.change(reasonInput, { target: { value: 'Relocated to lead Pampanga office' } });
    fireEvent.click(cascadeCheckbox);

    expect(confirmBtn).not.toBeDisabled();
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(branchService.moveUserBranch).toHaveBeenCalledTimes(1);
      expect(branchService.moveUserBranch).toHaveBeenCalledWith('broker-1', {
        branchId: 'b-2',
        reason: 'Relocated to lead Pampanga office',
        moveSupervisedAgents: true,
      });
    });
    expect(onMoved).toHaveBeenCalled();
  });

  it('hides supervised-agents cascade checkbox when moving an agent', () => {
    render(
      <MoveBranchModal
        isOpen
        user={{ id: 'agent-1', fullName: 'Elena Agent', role: 'agent', branch_name: 'Marikina (Main)' }}
        branches={BRANCHES}
        onClose={vi.fn()}
        onMoved={vi.fn()}
      />
    );
    expect(screen.queryByLabelText(/also move supervised agents/i)).toBeNull();
  });
});
