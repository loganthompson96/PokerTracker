import { findUserById } from '../services/users.js';
import { HttpError } from './errors.js';

const LEVEL = { player: 0, admin: 1, owner: 2 };

// The role is read from the database every time, so changes apply immediately.
export const loadUser = (pool) => async (req, res, next) => {
  if (req.session.userId) {
    req.user = await findUserById(pool, req.session.userId);
  }
  next();
};

export const requireRole = (role) => (req, res, next) => {
  if (!req.user) throw new HttpError(401, 'Please log in');
  if (LEVEL[req.user.role] < LEVEL[role]) throw new HttpError(403, 'You do not have access to that');
  next();
};

export async function startLogin(req, userId) {
  // A fresh session ID stops session fixation.
  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
  req.session.userId = userId;
  await new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}
