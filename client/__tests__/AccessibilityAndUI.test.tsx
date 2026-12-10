import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import App from '../src/App';
import { AuthModal } from '../src/components/AuthModal';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: ReactNode }) => (
    <div data-testid="mock-leaflet-map">{children}</div>
  ),
  TileLayer: () => null,
  Marker: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Popup: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  useMap: () => ({ setView: vi.fn() }),
  useMapEvents: () => ({}),
}));

describe('VaultMatch AI WCAG 2.1 AA Accessibility & UI Suite', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/auth/me')) {
          return new Response(JSON.stringify({ user: null }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.includes('/api/items')) {
          return new Response(JSON.stringify({ items: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.includes('/api/telemetry')) {
          return new Response(
            JSON.stringify({
              telemetry: {
                environmentId: 'campus',
                totalFound: 4,
                itemsDelivered: 1,
                deliveryRatePercent: 25,
                totalLostReports: 2,
                lostItemsReceivedBack: 1,
                activeVaultedCount: 3,
                personal: { itemsIFound: 0, foundAndDelivered: 0, lostItemsReceived: 0, karma: 0 },
              },
              ledger: [],
              system: { geminiConfigured: false, engineMode: 'simulation', dbMode: 'memory' },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({}), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );
  });

  it('Renders all required WCAG semantic landmarks (header, nav, main, footer) and Skip-to-main-content link', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('banner')).toBeInTheDocument();
      expect(screen.getByRole('navigation', { name: /primary navigation/i })).toBeInTheDocument();
      expect(screen.getByRole('main')).toBeInTheDocument();
      expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    });

    const skipLink = screen.getByRole('link', { name: /skip to main content/i });
    expect(skipLink).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByLabelText(/deployment environment/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/search vaulted items/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Google Maps' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: /open .* in google maps/i })).toHaveAttribute(
      'href',
      expect.stringContaining('https://www.google.com/maps/search/'),
    );
  });

  it('AuthModal uses role="dialog", aria-modal="true", explicit input labels, and closes on Escape key', () => {
    const onClose = vi.fn();
    render(<AuthModal isOpen={true} onClose={onClose} onSuccess={vi.fn()} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'auth-modal-title');
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Switches Deployment Environments and renders the 100% Pass-Rate QA Tests scorecard', async () => {
    render(<App />);

    const envSelect = await screen.findByLabelText(/deployment environment/i);
    fireEvent.change(envSelect, { target: { value: 'transit' } });

    await waitFor(() => {
      expect(screen.getByText(/public transit \/ mall · live blind-vault telemetry/i)).toBeInTheDocument();
    });

    const qaTab = screen.getByRole('button', { name: /qa tests/i });
    fireEvent.click(qaTab);

    await waitFor(() => {
      expect(screen.getByText(/100% pass rate/i)).toBeInTheDocument();
      expect(screen.getByText(/1\. code quality/i)).toBeInTheDocument();
      expect(screen.getByText(/6\. problem statement alignment/i)).toBeInTheDocument();
    });
  });
});
