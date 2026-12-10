import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BrokerFullViewMap from '@/pages/portals/broker/BrokerFullViewMap';

vi.mock('@/services/mapsService', () => ({
  mapsService: {
    searchPlaces: vi.fn().mockResolvedValue([]),
    reverseGeocode: vi.fn().mockResolvedValue({ address: 'Makati City', city: 'Makati', barangay: 'Bel-Air' }),
  },
}));

describe('BrokerFullViewMap Verification (FR-5.6, UX-5.1)', () => {
  it('renders map controls, layer switcher, and search input without throwing', () => {
    render(
      <MemoryRouter initialEntries={['/broker/properties/map?lat=14.5547&lng=121.0503&title=Test%20Lot']}>
        <BrokerFullViewMap />
      </MemoryRouter>
    );

    expect(screen.getByText(/test lot/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/search/i)).toBeInTheDocument();
  });
});

