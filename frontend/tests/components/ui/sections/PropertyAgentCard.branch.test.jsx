import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PropertyAgentCard from '@/components/ui/sections/PropertyAgentCard';

describe('PropertyAgentCard Branch Display (Client-Facing)', () => {
  it('displays advisor branch_name and branch_address clearly so clients know which office to consult', () => {
    const onSchedule = vi.fn();
    const onContact = vi.fn();

    render(
      <PropertyAgentCard
        agent={{
          name: 'Elena Rossi',
          brokerage: 'Human Shelter Realty',
          license: 'PRC-REB-0028491',
          phone: '+63 917 555 0192',
          email: 'elena@humanshelter.info',
          branch_name: 'Marikina (Main)',
          branch_address: '26 Domitilla St., Provident Village, Tañong, Marikina City',
        }}
        onScheduleViewing={onSchedule}
        onContactAgent={onContact}
        onOpenAgentModal={vi.fn()}
      />
    );

    expect(screen.getByText('Marikina (Main)')).toBeInTheDocument();
    expect(
      screen.getByText('26 Domitilla St., Provident Village, Tañong, Marikina City')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /schedule viewing/i }));
    fireEvent.click(screen.getByRole('button', { name: /inquire now/i }));
    expect(onSchedule).toHaveBeenCalledTimes(1);
    expect(onContact).toHaveBeenCalledTimes(1);
  });

  it('renders cleanly when branch_name and branch_address are omitted', () => {
    render(
      <PropertyAgentCard
        agent={{ name: 'Elena Rossi', brokerage: 'Human Shelter Realty' }}
        onScheduleViewing={vi.fn()}
        onContactAgent={vi.fn()}
        onOpenAgentModal={vi.fn()}
      />
    );

    expect(screen.getByText('Elena Rossi')).toBeInTheDocument();
    expect(screen.queryByText(/undefined/i)).toBeNull();
  });
});
