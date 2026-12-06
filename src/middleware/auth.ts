import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { eq } from 'drizzle-orm';
import { verifyToken } from '../lib/auth-helpers.ts';

export interface AuthRequest extends Request {
  userSession?: {
    id: number;
    uid: string;
    email: string;
    role: string;
    name: string | null;
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    let decodedToken: { uid: string; email?: string; name?: string };

    if (token.startsWith('local_')) {
      const decodedLocal = verifyToken(token);
      if (!decodedLocal) {
        return res.status(401).json({ error: 'Unauthorized: Invalid local token signature' });
      }
      decodedToken = {
        uid: decodedLocal.uid,
        email: decodedLocal.email,
        name: decodedLocal.name,
      };
    } else {
      decodedToken = await adminAuth.verifyIdToken(token);
    }
    
    // Sync with Postgres database and fetch user profile with correct ID & Role
    const dbUser = process.env.VERCEL
      ? (await db.select().from(users).where(eq(users.uid, decodedToken.uid)).limit(1))[0]
      : await getOrCreateUser(decodedToken.uid, decodedToken.email || '', decodedToken.name || '');

    if (!dbUser) return res.status(403).json({ error: 'This account has not been enabled for the HR portal.' });
    
    req.userSession = {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      role: dbUser.role,
      name: dbUser.name,
    };
    
    next();
  } catch (error) {
    console.error('Error verifying ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};
