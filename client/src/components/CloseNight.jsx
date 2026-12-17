import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api.js';
import { Balance } from './Balance.jsx';
import { Button, ConfirmDialog } from './ui.jsx';

export function CloseNight({ night }) {
  const [open, setOpen] = useState(false);
  const close = useMutation({
    mutationFn: () => api(`/sessions/${night.id}`, { method: 'PATCH', body: { closed: true } }),
    onSuccess: () => setOpen(false),
  });
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>Close night</Button>
      {open && (
        <ConfirmDialog
          title="Close this night?"
          confirmLabel={night.balanceCents === 0 ? 'Close night' : 'Close anyway'}
          variant="primary"
          mutation={close}
          onConfirm={() => close.mutate()}
          onClose={() => setOpen(false)}
        >
          <p>Players will not be able to change their results. Admins still can.</p>
          <Balance amounts={night.entries.map((entry) => entry.amountCents)} />
        </ConfirmDialog>
      )}
    </>
  );
}
