export interface TeachingAssignment {
  className: string;
  subject: string;
}

export interface DemoUser {
  id: string;
  email: string;
  fullName: string;
  roles: string[];
  homeroomClass: string | null;
  assignments: TeachingAssignment[];
}

const TOKEN_KEY = 'ggv_demo_token';
const ACTIVE_ROLE_KEY = 'ggv_demo_active_role';

// Uses sessionStorage intentionally so each laptop browser tab holds its own session!
export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(ACTIVE_ROLE_KEY);
  }
}

export function getActiveRole(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(ACTIVE_ROLE_KEY);
}

export function setActiveRole(role: string): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(ACTIVE_ROLE_KEY, role);
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...options, headers, cache: 'no-store' });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const msg =
      typeof data?.message === 'string'
        ? data.message
        : Array.isArray(data?.message)
          ? data.message.join(', ')
          : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export const ROLE_LABELS: Record<string, string> = {
  headteacher: 'Headteacher',
  deputy_head: 'Deputy Head',
  classroom_teacher: 'Class / Subject Teacher',
  parent: 'Parent / Carer',
};

export const DEMO_ACCOUNTS = [
  { email: 'head@demo.ggv', label: 'Headteacher', note: 'Whole-school, approve & publish results, audit', accent: '#173a7a' },
  { email: 'deputy@demo.ggv', label: 'Deputy Head', note: 'Whole-school, audit, return (cannot publish)', accent: '#0f766e' },
  { email: 'teacher@demo.ggv', label: 'Class Teacher (4B)', note: 'Homeroom 4B · Reading & Maths', accent: '#2563eb' },
  { email: 'teacher.parent@demo.ggv', label: 'Teacher + Parent', note: 'Homeroom 1A · 4B Science · Maya’s parent', accent: '#6d28d9' },
  { email: 'parent.a@demo.ggv', label: 'Parent A (Patel)', note: 'Amelia (4B) & Noah (1A)', accent: '#9f3a5d' },
  { email: 'parent.b@demo.ggv', label: 'Parent B (Carter)', note: 'Leo (4B) only', accent: '#9f3a5d' },
];
