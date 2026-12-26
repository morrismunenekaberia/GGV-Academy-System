import { createHash } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { pool } from './db';

const JWT_SECRET = process.env.JWT_SECRET ?? 'ggv-demo-local-secret';

export interface TeachingAssignment {
  className: string;
  subject: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  roles: string[];
  homeroomClass: string | null;
  assignments: TeachingAssignment[];
}

export function hashDemoPassword(password: string): string {
  return createHash('sha256').update(`ggv-demo:${password}`).digest('hex');
}

export function signToken(user: { id: string; email: string }): string {
  return jwt.sign({ sub: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: '12h',
  });
}

export async function loadUserById(id: string): Promise<AuthUser | null> {
  const res = await pool.query<{
    id: string;
    email: string;
    full_name: string;
    roles: string[];
    homeroom_class: string | null;
  }>(
    `SELECT id, email, full_name, roles, homeroom_class FROM users WHERE id = $1`,
    [id],
  );
  if (res.rowCount === 0) return null;
  const row = res.rows[0];
  const aRes = await pool.query<{ class_name: string; subject: string }>(
    `SELECT class_name, subject FROM teacher_assignments
     WHERE teacher_id = $1
     ORDER BY class_name DESC, subject ASC`,
    [row.id],
  );
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    roles: row.roles,
    homeroomClass: row.homeroom_class,
    assignments: aRes.rows.map((a) => ({
      className: a.class_name,
      subject: a.subject,
    })),
  };
}

export async function getAuthUser(req: Request): Promise<AuthUser> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new UnauthorizedException('Missing Bearer token');
  }
  const token = header.slice('Bearer '.length).trim();
  let payload: { sub?: string };
  try {
    payload = jwt.verify(token, JWT_SECRET) as { sub?: string };
  } catch {
    throw new UnauthorizedException('Invalid or expired token');
  }
  if (!payload.sub) {
    throw new UnauthorizedException('Invalid token payload');
  }
  const user = await loadUserById(payload.sub);
  if (!user) throw new UnauthorizedException('User not found');
  return user;
}

export function hasAnyRole(user: AuthUser, allowed: string[]): boolean {
  return user.roles.some((r) => allowed.includes(r));
}

export function requireRole(user: AuthUser, allowed: string[]): void {
  if (!hasAnyRole(user, allowed)) {
    throw new ForbiddenException(`Requires one of roles: ${allowed.join(', ')}`);
  }
}

export function isAssignedToSubject(
  user: AuthUser,
  className: string,
  subject: string,
): boolean {
  return user.assignments.some(
    (a) => a.className === className && a.subject === subject,
  );
}
