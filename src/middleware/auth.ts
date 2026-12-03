import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { adminUsers } from '../db/schema.ts';

const INITIAL_ADMIN_EMAIL = 'solitaryachiever29@gmail.com';

export interface AuthUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  authUser?: AuthUserRecord;
}

async function syncAdminUser(decoded: DecodedIdToken): Promise<AuthUserRecord> {
  const email = (decoded.email || '').trim().toLowerCase();
  const displayName = decoded.name || decoded.email || 'CCL User';

  const existing = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.uid, decoded.uid))
    .limit(1);

  if (existing.length > 0) {
    const current = existing[0];
    const shouldPromoteOwner =
      email === INITIAL_ADMIN_EMAIL && current.role !== 'ADMIN';
    const nextRole = shouldPromoteOwner ? 'ADMIN' : current.role;

    const [updated] = await db
      .update(adminUsers)
      .set({
        email: email || current.email,
        displayName,
        role: nextRole,
      })
      .where(eq(adminUsers.uid, decoded.uid))
      .returning();

    return {
      ...updated,
      role: updated.role as AuthUserRecord['role'],
    };
  }

  const adminCountResult = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(adminUsers)
    .where(eq(adminUsers.role, 'ADMIN'));

  const hasExistingAdmin = (adminCountResult[0]?.count ?? 0) > 0;
  const assignedRole =
    email === INITIAL_ADMIN_EMAIL || !hasExistingAdmin ? 'ADMIN' : 'VIEWER';

  const [created] = await db
    .insert(adminUsers)
    .values({
      uid: decoded.uid,
      email: email || `${decoded.uid}@unknown.local`,
      displayName,
      role: assignedRole,
    })
    .onConflictDoUpdate({
      target: adminUsers.uid,
      set: {
        email: email || `${decoded.uid}@unknown.local`,
        displayName,
      },
    })
    .returning();

  return {
    ...created,
    role: created.role as AuthUserRecord['role'],
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token missing' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.authUser = await syncAdminUser(decoded);
    next();
  } catch (error) {
    console.error('Firebase token verification error:', error);
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
};

export const requireOperator = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.authUser) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.authUser.role !== 'ADMIN' && req.authUser.role !== 'OPERATOR') {
    return res
      .status(403)
      .json({ error: 'Authorized auction operator or admin access required' });
  }
  next();
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.authUser) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.authUser.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Administrator access required' });
  }
  next();
};
