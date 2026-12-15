import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RiskBadge } from './RiskBadge';

describe('RiskBadge', () => {
  it('shows the risk level as text and as an accessible label', () => {
    render(<RiskBadge risk="high" />);
    expect(screen.getByLabelText('Risk level: high').textContent).toContain('High Risk');
  });
});
