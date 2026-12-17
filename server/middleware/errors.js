import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const CONSTRAINT_ERRORS = {
  users_username_key: [409, 'That name is already taken'],
  sessions_single_open: [409, 'Another night is still open. Close it first.'],
  entries_user_id_fkey: [409, 'That player has results or no longer exists'],
};

export function apiNotFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// Express recognises error handlers by their four arguments.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (error instanceof ZodError) {
    return res.status(400).json({ error: error.issues[0].message });
  }
  if (CONSTRAINT_ERRORS[error.constraint]) {
    const [status, message] = CONSTRAINT_ERRORS[error.constraint];
    return res.status(status).json({ error: message });
  }
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error(`${req.method} ${req.path} failed:`, error);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
