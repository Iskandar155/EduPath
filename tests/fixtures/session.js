import { randomUUID } from 'node:crypto';
import { issueSession } from '../../server/authSecurity.js';

// Only for in-memory repositories that do not perform password authentication.
export const mockCredential = randomUUID();
export const mockSession = (id, secret, role, email) => issueSession({id, role, email, password: mockCredential, sessionVersion:0}, secret);
export const fieldSession = (id, secret) => mockSession(id,secret,undefined,'fixture@example.invalid');
