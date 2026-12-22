// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LandingPage from './LandingPage';
import { buildCurve } from './curve';

afterEach(cleanup);

describe('LandingPage', () => {
  it('sends new visitors to the pre-filled demo login', () => {
    render(<MemoryRouter><LandingPage /></MemoryRouter>);
    expect(screen.getAllByRole('link', { name: 'Try the demo' })[0].getAttribute('href')).toBe('/login?demo');
  });

  it('redraws the curve when a review is skipped', () => {
    render(<MemoryRouter><LandingPage /></MemoryRouter>);
    expect(screen.getByText('Day 68')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'I skip one' }));
    expect(screen.queryByText('Day 68')).toBeNull();
    expect(screen.getByText('Missed')).toBeTruthy();
  });
});

describe('buildCurve', () => {
  it('ends both curves inside the plot', () => {
    for (const mode of ['keep', 'skip'] as const) {
      expect(Math.max(...buildCurve(mode).reviews.map((r) => r.x))).toBeLessThanOrEqual(984);
    }
  });
});
