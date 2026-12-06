import crypto from 'crypto';

function signingSecret(): string {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.VERCEL) throw new Error('JWT_SECRET is required on Vercel.');
  return 'super-secure-hr-master-portal-local-key-secret-2026';
}

export interface LocalTokenPayload {
  uid: string;
  email: string;
  name: string;
}

export function signToken(payload: LocalTokenPayload): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', signingSecret())
    .update(`${header}.${body}`)
    .digest('base64url');
  return `local_${header}.${body}.${signature}`;
}

export function verifyToken(token: string): LocalTokenPayload | null {
  try {
    if (!token.startsWith('local_')) return null;
    const jwtPart = token.slice(6); // Remove 'local_'
    const parts = jwtPart.split('.');
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    
    const expectedSignature = crypto
      .createHmac('sha256', signingSecret())
      .update(`${header}.${body}`)
      .digest('base64url');
      
    if (signature !== expectedSignature) return null;
    
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [salt, hash] = stored.split(':');
    const verifyHash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    return hash === verifyHash;
  } catch {
    return false;
  }
}
