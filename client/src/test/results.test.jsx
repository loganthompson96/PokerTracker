import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NightEditor, planChanges } from '../components/NightEditor.jsx';
import { MyResultForm } from '../pages/TonightPage.jsx';

const show = (element) => render(<QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>);
const sentBody = () => JSON.parse(fetch.mock.calls.at(-1)[1].body);

beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => Response.json({}))));
afterEach(() => vi.unstubAllGlobals());

describe('own result', () => {
  it('turns Lost and a plain amount into a negative result', async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    show(<MyResultForm nightId={4} onDone={onDone} />);
    expect(screen.getByRole('button', { name: 'Submit result' })).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'Lost' }));
    await user.type(screen.getByLabelText(/amount in dollars/), '20.50');
    await user.click(screen.getByRole('button', { name: 'Submit result' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(fetch.mock.calls[0][0]).toBe('/api/sessions/4/my-entry');
    expect(sentBody()).toEqual({ amountCents: -2050, rebuyCount: 0 });
  });

  it('starts from the saved result and shows server errors', async () => {
    fetch.mockResolvedValue(Response.json({ error: 'This night is closed.' }, { status: 409 }));
    const user = userEvent.setup();
    show(<MyResultForm nightId={4} entry={{ amountCents: -1500, rebuyCount: 2 }} onDone={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Lost' })).toBeChecked();
    expect(screen.getByLabelText(/amount in dollars/)).toHaveValue('15');
    await user.click(screen.getByRole('button', { name: 'Update result' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This night is closed.');
  });
});

describe('whole night', () => {
  const night = {
    id: 4,
    entries: [
      { userId: 1, username: 'Ann', amountCents: 1000, rebuyCount: 1 },
      { userId: 2, username: 'Bob', amountCents: -600, rebuyCount: 0 },
    ],
  };
  const players = [{ id: 1, username: 'Ann' }, { id: 2, username: 'Bob' }, { id: 3, username: 'Cy' }];

  it('sends only what changed', async () => {
    const user = userEvent.setup();
    show(<NightEditor night={night} players={players} onDone={() => {}} />);
    expect(screen.getByText('Off by $4.00: more won than lost.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'No changes' })).toBeDisabled();

    await user.clear(screen.getByLabelText('Bob: amount in dollars'));
    await user.type(screen.getByLabelText('Cy: amount in dollars'), '10');
    await user.click(screen.getAllByRole('radio', { name: 'Lost' })[2]);
    expect(screen.getByText('Adds up to $0.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save 2 changes' }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody()).toEqual({
      entries: [{ userId: 3, amountCents: -1000, rebuyCount: 0 }],
      removeUserIds: [2],
    });
  });

  it('blocks saving while an amount is invalid', async () => {
    const user = userEvent.setup();
    show(<NightEditor night={night} players={players} onDone={() => {}} />);
    await user.type(screen.getByLabelText('Cy: amount in dollars'), '1.234');
    expect(screen.getByRole('alert')).toHaveTextContent(/not valid/);
    expect(screen.getByRole('button', { name: /Save|No changes/ })).toBeDisabled();
  });

  it('treats a row changed back to its saved value as unchanged', () => {
    const plan = planChanges(night.entries, { 1: { lost: false, dollars: '10.00', rebuys: '1' } });
    expect(plan).toEqual({ entries: [], removeUserIds: [], invalid: false, amounts: [-600, 1000] });
  });
});
