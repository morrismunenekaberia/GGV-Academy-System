import { createHash } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { pool } from './db';

const JWT_SECRET = process.env.JWT_SECRET ?? 'ggv-demo-local-secret';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  roles: string[];
  classNames: string[];
}

export function hashDemoPassword(password: string): string {
  return createHash('sha256').update(`ggv-demo:${password}`).digest('hex');
}

export function signToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: '12h',
  });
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
  const res = await pool.query<{
    id: string;
    email: string;
    full_name: string;
    roles: string[];
    class_names: string[];
  }>(
    `SELECT id, email, full_name, roles, class_names FROM users WHERE id = $1`,
    [payload.sub],
  );
  if (res.rowCount === 0) {
    throw new UnauthorizedException('User not found');
  }
  const row = res.rows[0];
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    roles: row.roles,
    classNames: row.class_names,
  };
}

export function hasAnyRole(user: AuthUser, allowed: string[]): boolean {
  return user.roles.some((r) => allowed.includes(r));
}

export function requireRole(user: AuthUser, allowed: string[]): void {
  if (!hasAnyRole(user, allowed)) {
    throw new ForbiddenException(
      `Requires one of roles: ${allowed.join(', ')}`,
    );
  }
}
