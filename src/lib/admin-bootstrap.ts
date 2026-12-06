import { HttpError } from './api';
import type { Store, User } from './db';
export function checkAdminBootstrap(db: Store, user: User | null, configuredEmail = process.env.ADMIN_BOOTSTRAP_EMAIL) {
  if (!configuredEmail?.trim()) throw new HttpError(404, 'Administrator setup is not enabled');
  if (!user || user.email.toLowerCase() !== configuredEmail.trim().toLowerCase()) throw new HttpError(403, 'Sign in with the account authorized for administrator setup');
  if (db.users.some(u=>u.role === 'ADMIN') || db.auditLogs.some(a=>a.action === 'admin_bootstrap_consumed')) throw new HttpError(409, 'Administrator setup has already been completed. Ask an existing administrator for access.');
  if (user.suspended) throw new HttpError(403, 'Account is suspended');
}
