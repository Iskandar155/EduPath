import { randomUUID } from 'node:crypto';
import { issueSession } from '../../server/authSecurity.js';

// Only for in-memory repositories that do not perform password authentication.
export const mockCredential = randomUUID();
export const mockSession = (id, secret, role) => issueSession({id, role, password: mockCredential}, secret);
