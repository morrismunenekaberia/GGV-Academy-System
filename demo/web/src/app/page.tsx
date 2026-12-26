'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  RotateCcw,
  School,
  ScrollText,
  Send,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import {
  apiFetch,
  DemoUser,
  getActiveRole,
  getToken,
  ROLE_LABELS,
  setActiveRole,
  setToken,
} from '@/lib/api';

type SectionId = 'overview' | 'attendance' | 'assessments' | 'children' | 'notifications' | 'audit';

interface AttendanceRow {
  pupil_id: string;
  full_name: string;
  class_name: string;
  year_group: string;
  status: 'present' | 'late' | 'absent' | 'unmarked';
}

interface RegisterStatus {
  class_name: string;
  phase: string;
  total: number;
  marked: number;
  teacher_name: string | null;
}

interface OverviewSummary {
  attendance: { total: number; present: number; late: number; absent: number; unmarked: number };
  registers: RegisterStatus[];
  publishedGradeCounts: { grade: string; count: number }[];
  assessmentStatusCounts: { status: string; count: number }[];
}

interface AssessmentRow {
  id: string;
  title: string;
  subject: string;
  class_name: string;
  status: 'draft' | 'submitted' | 'published';
  submitted_at: string | null;
  published_at: string | null;
  returned_at: string | null;
  return_reason: string | null;
  created_by_name: string | null;
  submitted_by_name: string | null;
  published_by_name: string | null;
  returned_by_name: string | null;
  result_count: number;
}

interface ResultRow {
  id: string;
  pupil_id: string;
  full_name: string;
  class_name: string;
  grade: 'Emerging' | 'Expected' | 'Greater Depth';
  comment: string;
  status: string;
}

interface ParentChild {
  id: string;
  fullName: string;
  className: string;
  yearGroup: string;
  todayAttendance: string;
  publishedResults: {
    id: string;
    title: string;
    subject: string;
    grade: string;
    comment: string;
  }[];
}

interface NotificationRow {
  id: number;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

interface AuditEntry {
  id: number;
  occurred_at: string;
  actor_name: string;
  actor_email: string;
  actor_roles: string[];
  action: string;
  detail: string;
}

function defaultSectionForRole(role: string): SectionId {
  if (role === 'parent') return 'children';
  if (role === 'classroom_teacher') return 'attendance';
  return 'overview';
}

function shortTime(ts: string | null): string {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function WorkspacePage() {
  const router = useRouter();
  const [user, setUser] = useState<DemoUser | null>(null);
  const [activeRole, setRoleState] = useState<string>('');
  const [section, setSection] = useState<SectionId>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [overview, setOverview] = useState<OverviewSummary | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [canMarkAttendance, setCanMarkAttendance] = useState(false);
  const [assessments, setAssessments] = useState<AssessmentRow[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>('');
  const [results, setResults] = useState<ResultRow[]>([]);
  const [children, setChildren] = useState<ParentChild[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  // Inline confirmation & return-reason UI (no browser confirm() popups)
  const [confirmReset, setConfirmReset] = useState(false);
  const [returningId, setReturningId] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState('');

  const loadRoleData = useCallback(
    async (role: string, pickAssessmentId?: string) => {
      try {
        if (role === 'headteacher' || role === 'deputy_head') {
          const [ov, att, ass, au] = await Promise.all([
            apiFetch<OverviewSummary>('/api/overview/summary'),
            apiFetch<{ entries: AttendanceRow[]; canMark: boolean }>('/api/attendance'),
            apiFetch<{ assessments: AssessmentRow[] }>('/api/assessments'),
            apiFetch<{ entries: AuditEntry[] }>('/api/audit'),
          ]);
          setOverview(ov);
          setAttendance(att.entries);
          setCanMarkAttendance(att.canMark);
          setAssessments(ass.assessments);
          setAudit(au.entries);
          const chosenId =
            ass.assessments.find((a) => a.id === pickAssessmentId)?.id ??
            ass.assessments.find((a) => a.status === 'submitted')?.id ??
            ass.assessments[0]?.id ??
            '';
          setSelectedAssessmentId(chosenId);
          if (chosenId) {
            const rr = await apiFetch<{ results: ResultRow[] }>(
              `/api/assessments/${chosenId}/results`,
            );
            setResults(rr.results);
          } else {
            setResults([]);
          }
        } else if (role === 'classroom_teacher') {
          const [att, ass] = await Promise.all([
            apiFetch<{ entries: AttendanceRow[]; canMark: boolean }>('/api/attendance'),
            apiFetch<{ assessments: AssessmentRow[] }>('/api/assessments'),
          ]);
          setAttendance(att.entries);
          setCanMarkAttendance(att.canMark);
          setAssessments(ass.assessments);
          const chosenId =
            ass.assessments.find((a) => a.id === pickAssessmentId)?.id ??
            ass.assessments.find((a) => a.status === 'draft')?.id ??
            ass.assessments[0]?.id ??
            '';
          setSelectedAssessmentId(chosenId);
          if (chosenId) {
            const rr = await apiFetch<{ results: ResultRow[] }>(
              `/api/assessments/${chosenId}/results`,
            );
            setResults(rr.results);
          } else {
            setResults([]);
          }
        } else if (role === 'parent') {
          const [p, n] = await Promise.all([
            apiFetch<{ children: ParentChild[] }>('/api/parent/children'),
            apiFetch<{ unreadCount: number; notifications: NotificationRow[] }>(
              '/api/parent/notifications',
            ),
          ]);
          setChildren(p.children);
          setSelectedChildId((prev) =>
            p.children.some((c) => c.id === prev) ? prev : (p.children[0]?.id ?? ''),
          );
          setNotifications(n.notifications);
          setUnreadCount(n.unreadCount);
        }
        setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } catch (e) {
        setMessage({
          type: 'error',
          text: e instanceof Error ? e.message : 'Failed to load workspace data',
        });
      }
    },
    [],
  );

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    apiFetch<{ user: DemoUser }>('/api/auth/me')
      .then(async ({ user: u }) => {
        setUser(u);
        const saved = getActiveRole();
        const role = saved && u.roles.includes(saved) ? saved : u.roles[0];
        setRoleState(role);
        setActiveRole(role);
        setSection(defaultSectionForRole(role));
        await loadRoleData(role);
      })
      .catch(() => {
        setToken(null);
        router.replace('/login');
      })
      .finally(() => setLoading(false));
  }, [router, loadRoleData]);

  useEffect(() => {
    if (!autoRefresh || !user || !activeRole) return;
    const id = setInterval(() => {
      loadRoleData(activeRole, selectedAssessmentId);
    }, 5000);
    return () => clearInterval(id);
  }, [autoRefresh, user, activeRole, selectedAssessmentId, loadRoleData]);

  async function flashAction(fn: () => Promise<string>) {
    setMessage(null);
    try {
      const text = await fn();
      setMessage({ type: 'ok', text });
      await loadRoleData(activeRole, selectedAssessmentId);
    } catch (e) {
      setMessage({
        type: 'error',
        text: e instanceof Error ? e.message : 'Action failed',
      });
    }
  }

  async function switchRole(next: string) {
    setRoleState(next);
    setActiveRole(next);
    setSection(defaultSectionForRole(next));
    setMessage(null);
    setSidebarOpen(false);
    await loadRoleData(next);
  }

  function navTo(target: SectionId) {
    setSection(target);
    setSidebarOpen(false);
    if (target === 'notifications' && unreadCount > 0) {
      apiFetch('/api/parent/notifications/read', { method: 'POST' })
        .then(() => setUnreadCount(0))
        .catch(() => undefined);
    }
  }

  if (loading || !user) {
    return (
      <main className="container">
        <div className="card">Loading demo workspace…</div>
      </main>
    );
  }

  const isLeader = activeRole === 'headteacher' || activeRole === 'deputy_head';
  const isHead = activeRole === 'headteacher';
  const isTeacher = activeRole === 'classroom_teacher';
  const isParent = activeRole === 'parent';

  const selectedAssessment = assessments.find((a) => a.id === selectedAssessmentId) ?? null;
  const activeChild = children.find((c) => c.id === selectedChildId) ?? children[0];
  const pendingApprovalsCount = assessments.filter((a) => a.status === 'submitted').length;

  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const lateCount = attendance.filter((a) => a.status === 'late').length;
  const absentCount = attendance.filter((a) => a.status === 'absent').length;
  const unmarkedCount = attendance.filter((a) => a.status === 'unmarked').length;

  const navItems: { id: SectionId; label: string; icon: React.ReactNode; badge?: number }[] = [];
  if (isLeader) {
    navItems.push({ id: 'overview', label: 'Overview', icon: <LayoutDashboard size={17} /> });
    navItems.push({ id: 'attendance', label: 'Attendance (Read-only)', icon: <ClipboardCheck size={17} /> });
    navItems.push({
      id: 'assessments',
      label: 'Assessments',
      icon: <BookOpenCheck size={17} />,
      badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
    });
    navItems.push({ id: 'audit', label: 'Audit Log', icon: <ScrollText size={17} /> });
  } else if (isTeacher) {
    navItems.push({
      id: 'attendance',
      label: user.homeroomClass ? `Register (${user.homeroomClass})` : 'Attendance',
      icon: <ClipboardCheck size={17} />,
    });
    navItems.push({ id: 'assessments', label: 'My Assessments', icon: <BookOpenCheck size={17} /> });
  } else if (isParent) {
    navItems.push({ id: 'children', label: 'My Children', icon: <Users size={17} /> });
    navItems.push({
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell size={17} />,
      badge: unreadCount > 0 ? unreadCount : undefined,
    });
  }

  const sectionTitle =
    navItems.find((n) => n.id === section)?.label ?? (ROLE_LABELS[activeRole] ?? activeRole);

  return (
    <div className="shell">
      <div
        className={`overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar Menu */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Workspace navigation">
        <div className="sidebar-brand">
          <div
            aria-hidden="true"
            style={{
              width: 38,
              height: 38,
              borderRadius: 9,
              background: '#fff',
              color: '#0f2557',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <School size={21} />
          </div>
          <div>
            <strong>GGV Academy</strong>
            <small>{ROLE_LABELS[activeRole] ?? activeRole}</small>
          </div>
        </div>

        <p className="nav-label">Workspace</p>
        <nav className="nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-btn ${section === item.id ? 'active' : ''}`}
              onClick={() => navTo(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="user-card">
            <strong>{user.fullName}</strong>
            <small>{user.email}</small>
            {isTeacher && user.assignments.length > 0 && (
              <small style={{ marginTop: 4 }}>
                Teaches:{' '}
                {user.assignments.map((a) => `${a.className} ${a.subject}`).join(' · ')}
              </small>
            )}
          </div>

          {user.roles.length > 1 && (
            <div className="role-switch" aria-label="Switch active role">
              {user.roles.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`role-pill ${activeRole === r ? 'active' : ''}`}
                  onClick={() => switchRole(r)}
                >
                  {r === 'classroom_teacher' ? 'Teacher' : ROLE_LABELS[r] ?? r}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            className="nav-btn"
            onClick={() => {
              setToken(null);
              router.replace('/login');
            }}
          >
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-col">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-btn"
              aria-label="Open menu"
              onClick={() => setSidebarOpen((v) => !v)}
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <h1 className="topbar-title">{sectionTitle}</h1>
          </div>

          <div className="topbar-right">
            {lastUpdated && <span className="muted">Updated {lastUpdated}</span>}
            <label className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              Live (5s)
            </label>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => loadRoleData(activeRole, selectedAssessmentId)}
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
        </header>

        <main className="container">
          {message && (
            <div className={`notice ${message.type === 'ok' ? 'notice-ok' : 'notice-error'}`}>
              <span>{message.text}</span>
              <button type="button" className="btn btn-sm" onClick={() => setMessage(null)}>
                Dismiss
              </button>
            </div>
          )}

          {/* OVERVIEW (Headteacher & Deputy Head) */}
          {section === 'overview' && isLeader && overview && (
            <>
              <div className="kpi-grid">
                <div className="kpi">
                  <div className="kpi-label">Total pupils</div>
                  <div className="kpi-value">{overview.attendance.total}</div>
                </div>
                <div className="kpi">
                  <div className="kpi-label">Present</div>
                  <div className="kpi-value" style={{ color: '#166534' }}>
                    {overview.attendance.present}
                  </div>
                </div>
                <div className="kpi">
                  <div className="kpi-label">Late</div>
                  <div className="kpi-value" style={{ color: '#92400e' }}>
                    {overview.attendance.late}
                  </div>
                </div>
                <div className="kpi">
                  <div className="kpi-label">Absent</div>
                  <div className="kpi-value" style={{ color: '#991b1b' }}>
                    {overview.attendance.absent}
                  </div>
                </div>
                <div className="kpi">
                  <div className="kpi-label">Unmarked</div>
                  <div className="kpi-value" style={{ color: '#475569' }}>
                    {overview.attendance.unmarked}
                  </div>
                </div>
              </div>

              {/* Feature #2: Class Register Completion Indicator */}
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>Today&apos;s Class Registers</h2>
                    <p className="muted">
                      Only assigned homeroom class teachers mark attendance (read-only for leadership).
                    </p>
                  </div>
                </div>
                <div className="kpi-grid">
                  {overview.registers.map((reg) => {
                    const complete = reg.marked >= reg.total && reg.total > 0;
                    return (
                      <div key={reg.class_name} className="kpi">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong>Class {reg.class_name}</strong>
                          <span className={`badge ${complete ? 'badge-complete' : 'badge-incomplete'}`}>
                            {complete ? 'Taken' : reg.marked === 0 ? 'Not taken' : 'Partial'}
                          </span>
                        </div>
                        <p className="muted" style={{ marginTop: 6 }}>
                          {reg.marked} / {reg.total} marked · {reg.phase}
                        </p>
                        <p className="muted">
                          Class teacher: {reg.teacher_name ?? 'Unassigned'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="card">
                <div className="card-head">
                  <h2>Assessment Status &amp; Published Grades</h2>
                </div>
                <div className="row-actions" style={{ marginBottom: 10 }}>
                  {overview.assessmentStatusCounts.map((s) => (
                    <span key={s.status} className={`badge badge-${s.status}`}>
                      {s.status}: {s.count}
                    </span>
                  ))}
                </div>
                <div className="row-actions">
                  {overview.publishedGradeCounts.map((g) => (
                    <span key={g.grade} className="badge badge-published">
                      {g.grade}: {g.count}
                    </span>
                  ))}
                </div>
              </section>

              {isHead && (
                <section className="card">
                  <div className="card-head">
                    <div>
                      <h2>Demo Controls (Headteacher Only)</h2>
                      <p className="muted">Reset all demo data back to the clean pitch seed.</p>
                    </div>
                    {!confirmReset ? (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setConfirmReset(true)}
                      >
                        <RotateCcw size={14} /> Reset Demo
                      </button>
                    ) : (
                      <div className="row-actions">
                        <span className="muted">Reset database now?</span>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => {
                            setConfirmReset(false);
                            flashAction(async () => {
                              await apiFetch('/api/demo/reset', { method: 'POST' });
                              return 'Demo database reset to clean synthetic seed.';
                            });
                          }}
                        >
                          Yes, reset
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setConfirmReset(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </>
          )}

          {/* ATTENDANCE REGISTER */}
          {section === 'attendance' && (isTeacher || isLeader) && (
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>
                    {isTeacher && user.homeroomClass
                      ? `Class ${user.homeroomClass} — Morning Register`
                      : 'Whole-school Attendance (Read-only)'}
                  </h2>
                  <p className="muted">
                    Present: {presentCount} · Late: {lateCount} · Absent: {absentCount} · Unmarked:{' '}
                    {unmarkedCount}
                  </p>
                </div>
                {canMarkAttendance && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      flashAction(async () => {
                        await apiFetch('/api/attendance/mark-all-present', { method: 'POST' });
                        return `Marked all pupils in ${user.homeroomClass} present.`;
                      })
                    }
                  >
                    <CheckCircle2 size={14} /> Mark all present
                  </button>
                )}
              </div>

              {isLeader && (
                <div className="notice notice-info" style={{ marginBottom: 12 }}>
                  <span>
                    Read-only view. Only the assigned <strong>homeroom class teacher</strong> can mark
                    attendance.
                  </span>
                </div>
              )}

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Pupil</th>
                      <th>Class</th>
                      <th>Status</th>
                      {canMarkAttendance && <th>Mark</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {attendance.map((row) => (
                      <tr key={row.pupil_id}>
                        <td><strong>{row.full_name}</strong></td>
                        <td>{row.class_name}</td>
                        <td>
                          <span className={`badge badge-${row.status}`}>{row.status}</span>
                        </td>
                        {canMarkAttendance && (
                          <td>
                            <div className="row-actions">
                              {(['present', 'late', 'absent'] as const).map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  className={`btn btn-sm ${row.status === s ? 'btn-primary' : ''}`}
                                  onClick={() =>
                                    flashAction(async () => {
                                      await apiFetch('/api/attendance', {
                                        method: 'POST',
                                        body: JSON.stringify({ pupilId: row.pupil_id, status: s }),
                                      });
                                      return `${row.full_name} marked ${s}.`;
                                    })
                                  }
                                >
                                  {s}
                                </button>
                              ))}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ASSESSMENTS (3-step pipeline: draft -> submitted -> published) */}
          {section === 'assessments' && (isTeacher || isLeader) && (
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Assessments &amp; Results</h2>
                  <p className="muted">
                    Draft → Submitted (Teacher) → Approved &amp; Published (Headteacher only).
                  </p>
                </div>
              </div>

              {activeRole === 'deputy_head' && (
                <div className="notice notice-info" style={{ marginBottom: 12 }}>
                  <span>
                    Deputy Head can review and return assessments to draft with a reason. Only the{' '}
                    <strong>Headteacher</strong> can approve &amp; publish results live to parents.
                  </span>
                </div>
              )}

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Assessment</th>
                      <th>Class / Subject</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assessments.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{
                              borderColor: selectedAssessmentId === a.id ? '#173a7a' : undefined,
                              fontWeight: selectedAssessmentId === a.id ? 700 : 500,
                            }}
                            onClick={() => {
                              setSelectedAssessmentId(a.id);
                              loadRoleData(activeRole, a.id);
                            }}
                          >
                            {a.title}
                          </button>
                        </td>
                        <td>
                          {a.class_name} · {a.subject}
                        </td>
                        <td>
                          <span className={`badge badge-${a.status}`}>{a.status}</span>
                        </td>
                        <td>
                          <div className="row-actions">
                            {isTeacher && a.status === 'draft' && (
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={() =>
                                  flashAction(async () => {
                                    await apiFetch(`/api/assessments/${a.id}/submit`, {
                                      method: 'POST',
                                    });
                                    return `${a.title} submitted to Headteacher.`;
                                  })
                                }
                              >
                                <Send size={13} /> Submit
                              </button>
                            )}
                            {isHead && a.status === 'submitted' && (
                              <button
                                type="button"
                                className="btn btn-sm btn-success"
                                onClick={() =>
                                  flashAction(async () => {
                                    await apiFetch(`/api/assessments/${a.id}/publish`, {
                                      method: 'POST',
                                    });
                                    return `${a.title} published live to parents!`;
                                  })
                                }
                              >
                                <CheckCircle2 size={13} /> Approve &amp; Publish
                              </button>
                            )}
                            {isLeader && (a.status === 'submitted' || a.status === 'published') && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => {
                                  setReturningId(a.id);
                                  setReturnReason('');
                                }}
                              >
                                <Undo2 size={13} /> Return to draft
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Inline Return-with-Reason form (#5) */}
              {returningId && isLeader && (
                <div className="notice notice-warn" style={{ marginTop: 12 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', width: '100%' }}>
                    <strong>Reason for returning to draft:</strong>
                    <input
                      className="input"
                      style={{ flex: '1 1 220px' }}
                      placeholder="e.g. Please double-check Leo's comment"
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={!returnReason.trim()}
                      onClick={() => {
                        const target = returningId;
                        const reason = returnReason.trim();
                        setReturningId(null);
                        setReturnReason('');
                        flashAction(async () => {
                          await apiFetch(`/api/assessments/${target}/return`, {
                            method: 'POST',
                            body: JSON.stringify({ reason }),
                          });
                          return 'Assessment returned to draft with reason.';
                        });
                      }}
                    >
                      Confirm return
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => setReturningId(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Selected assessment 3-step pipeline + results */}
              {selectedAssessment && (
                <div style={{ marginTop: 18 }}>
                  <div className="stepper" aria-label="Assessment progress">
                    <span className={`step ${selectedAssessment.status === 'draft' ? 'current' : 'done'}`}>
                      1. Draft {selectedAssessment.created_by_name ? `(${selectedAssessment.created_by_name})` : ''}
                    </span>
                    <span className="step-arrow">→</span>
                    <span
                      className={`step ${
                        selectedAssessment.status === 'submitted'
                          ? 'current'
                          : selectedAssessment.status === 'published'
                            ? 'done'
                            : ''
                      }`}
                    >
                      2. Submitted{' '}
                      {selectedAssessment.submitted_by_name
                        ? `(${selectedAssessment.submitted_by_name}${
                            selectedAssessment.submitted_at
                              ? `, ${shortTime(selectedAssessment.submitted_at)}`
                              : ''
                          })`
                        : ''}
                    </span>
                    <span className="step-arrow">→</span>
                    <span className={`step ${selectedAssessment.status === 'published' ? 'done' : ''}`}>
                      3. Published{' '}
                      {selectedAssessment.published_by_name
                        ? `(${selectedAssessment.published_by_name}${
                            selectedAssessment.published_at
                              ? `, ${shortTime(selectedAssessment.published_at)}`
                              : ''
                          })`
                        : ''}
                    </span>
                  </div>

                  {/* Feature #5: Return reason banner visible to Teacher & Leaders */}
                  {selectedAssessment.return_reason && (
                    <div className="notice notice-warn" style={{ margin: '10px 0' }}>
                      <span>
                        <strong>Returned to draft</strong>
                        {selectedAssessment.returned_by_name
                          ? ` by ${selectedAssessment.returned_by_name}`
                          : ''}
                        : &ldquo;{selectedAssessment.return_reason}&rdquo;
                      </span>
                    </div>
                  )}

                  <div className="table-wrap" style={{ marginTop: 10 }}>
                    <table>
                      <thead>
                        <tr>
                          <th>Pupil</th>
                          <th>Grade</th>
                          <th>Comment</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.map((r) => (
                          <tr key={r.id}>
                            <td><strong>{r.full_name}</strong></td>
                            <td>
                              {isTeacher && r.status === 'draft' ? (
                                <select
                                  className="input"
                                  value={r.grade}
                                  onChange={(e) =>
                                    flashAction(async () => {
                                      await apiFetch(`/api/results/${r.id}`, {
                                        method: 'PUT',
                                        body: JSON.stringify({
                                          grade: e.target.value,
                                          comment: r.comment,
                                        }),
                                      });
                                      return `${r.full_name} updated to ${e.target.value} (draft).`;
                                    })
                                  }
                                >
                                  <option value="Emerging">Emerging</option>
                                  <option value="Expected">Expected</option>
                                  <option value="Greater Depth">Greater Depth</option>
                                </select>
                              ) : (
                                r.grade
                              )}
                            </td>
                            <td className="muted">{r.comment}</td>
                            <td>
                              <span className={`badge badge-${r.status}`}>{r.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* AUDIT LOG (Headteacher & Deputy Head) */}
          {section === 'audit' && isLeader && (
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Immutable Audit Log</h2>
                  <p className="muted">Append-only trail of every action taken in the demo.</p>
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Actor</th>
                      <th>Action</th>
                      <th>Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.map((entry) => (
                      <tr key={entry.id}>
                        <td className="muted" style={{ whiteSpace: 'nowrap' }}>
                          {shortTime(entry.occurred_at)}
                        </td>
                        <td><strong>{entry.actor_name}</strong></td>
                        <td><code>{entry.action}</code></td>
                        <td>{entry.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* PARENT: MY CHILDREN */}
          {section === 'children' && isParent && (
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>My Children</h2>
                  <p className="muted">
                    Only your own linked child(ren) and <strong>published</strong> results appear here.
                    Draft and submitted results stay hidden.
                  </p>
                </div>
                {children.length > 1 && (
                  <div className="row-actions">
                    {children.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`btn btn-sm ${selectedChildId === c.id ? 'btn-primary' : ''}`}
                        onClick={() => setSelectedChildId(c.id)}
                      >
                        {c.fullName} ({c.className})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {activeChild ? (
                <>
                  <div className="kpi-grid" style={{ marginBottom: 14 }}>
                    <div className="kpi">
                      <div className="kpi-label">Child</div>
                      <div className="kpi-value" style={{ fontSize: 20 }}>
                        {activeChild.fullName}
                      </div>
                    </div>
                    <div className="kpi">
                      <div className="kpi-label">Class</div>
                      <div className="kpi-value" style={{ fontSize: 20 }}>
                        {activeChild.className} · {activeChild.yearGroup}
                      </div>
                    </div>
                    <div className="kpi">
                      <div className="kpi-label">Today&apos;s Attendance</div>
                      <div style={{ marginTop: 8 }}>
                        <span className={`badge badge-${activeChild.todayAttendance}`}>
                          {activeChild.todayAttendance}
                        </span>
                      </div>
                    </div>
                  </div>

                  <h3 style={{ fontSize: 14, marginBottom: 8 }}>Published Results</h3>
                  {activeChild.publishedResults.length === 0 ? (
                    <p className="muted">No published results yet.</p>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Subject</th>
                            <th>Assessment</th>
                            <th>Grade</th>
                            <th>Comment</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeChild.publishedResults.map((res) => (
                            <tr key={res.id}>
                              <td><strong>{res.subject}</strong></td>
                              <td>{res.title}</td>
                              <td><span className="badge badge-published">{res.grade}</span></td>
                              <td className="muted">{res.comment}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              ) : (
                <p className="muted">No linked children found.</p>
              )}
            </section>
          )}

          {/* PARENT: NOTIFICATIONS (#1) */}
          {section === 'notifications' && isParent && (
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Notifications</h2>
                  <p className="muted">Live updates when the Headteacher publishes new results.</p>
                </div>
              </div>
              {notifications.length === 0 ? (
                <p className="muted">No notifications yet. Watch this badge light up when results are published!</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Title</th>
                        <th>Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {notifications.map((n) => (
                        <tr key={n.id}>
                          <td className="muted" style={{ whiteSpace: 'nowrap' }}>
                            {shortTime(n.created_at)}
                          </td>
                          <td><strong>{n.title}</strong></td>
                          <td>{n.body}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
