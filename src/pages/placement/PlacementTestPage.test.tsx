import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PlacementTestPage from './PlacementTestPage';
import bank from '../../../shared/placement-bank.json';

type BankQ = { options: string[]; answerIndex: number };
const osBank = (bank as Record<string, BankQ[]>)['pt-7'];

function renderTest() {
  return render(
    <MemoryRouter initialEntries={['/placement/pt-7']}>
      <Routes>
        <Route path="/placement/:id" element={<PlacementTestPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('PlacementTestPage (mock mode)', () => {
  it('lets a student answer, submit, and see weak topics sent to revision', async () => {
    renderTest();
    expect(await screen.findByText(/Question 1 of 12/)).toBeTruthy();

    // Answer the first question correctly, skip the rest.
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(osBank[0].options[osBank[0].answerIndex]) }));
    expect(screen.getByText(/1 answered/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Question 12' }));
    fireEvent.click(await screen.findByRole('button', { name: /Submit \(1\/12\)/ }));

    expect(await screen.findByText('1 / 12 correct')).toBeTruthy();
    expect(screen.getByText('Added to your revision queue')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Revise these now' })).toBeTruthy();
    // Every question is shown again with its explanation.
    expect(screen.getAllByText(/Your answer:/)).toHaveLength(12);
  });
});
