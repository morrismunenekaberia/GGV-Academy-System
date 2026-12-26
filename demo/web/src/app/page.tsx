'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  School,
  Send,
  ShieldAlert,
  Unlock,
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

interface AttendanceRow {
  pupil_id: string;
  full_name: string;
  class_name: string;
  year_group: string;
  status: 'present' | 'late' | 'absent';
}

interface AssessmentRow {
  id: string;
  title: string;
  subject: string;
  class_name: string;
  status: 'draft' | 'submitted' | 'locked' | 'published';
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

interface GovernanceSummary {
  note: string;
  attendance: { total: number; present: number; late: number; absent: number };
  attendanceByPhase: { phase: string; pupil_count: number; attending: number }[];
  publishedGradeCounts: { grade: string; count: number }[];
  assessmentStatusCounts: { status: string; count: number }[];
}

interface AuditEntry {
  id: number;
  occurred_at: string;
  actor_email: string;
  actor_roles: string[];
  action: string;
  detail: string;
}

export default function WorkspacePage() {
  const router = useRouter();
  const [user, setUser] = useState<DemoUser | null>(null);
  const [activeRole, setRoleState] = useState<string>('');
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [assessments, setAssessments] = useState<AssessmentRow[]>([]);
  const [selectedAssessment, setSelectedAssessment] = useState<AssessmentRow | null>(null);
  const [results, setResults] = useState<ResultRow[]>([]);
  const [children, setChildren] = useState<ParentChild[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [gov, setGov] = useState<GovernanceSummary | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  const loadRoleData = useCallback(
    async (u: DemoUser, role: string, currentAssessmentId?: string) => {
      try {
        if (role === 'classroom_teacher' || role === 'deputy_head' || role === 'headteacher') {
          const [att, ass] = await Promise.all([
            apiFetch<{ entries: AttendanceRow[] }>('/api/attendance'),
            apiFetch<{ assessments: AssessmentRow[] }>('/api/assessments'),
          ]);
          setAttendance(att.entries);
          setAssessments(ass.assessments);
          const pick =
            ass.assessments.find((a) => a.id === currentAssessmentId) ??
            ass.assessments.find((a) => a.status !== 'published') ??
            ass.assessments[0] ??
            null;
          setSelectedAssessment(pick);
          if (pick) {
            const rr = await apiFetch<{ results: ResultRow[] }>(
              `/api/assessments/${pick.id}/results`,
            );
            setResults(rr.results);
          } else {
            setResults([]);
          }
        }
        if (role === 'parent') {
          const p = await apiFetch<{ children: ParentChild[] }>('/api/parent/children');
          setChildren(p.children);
          setSelectedChildId((prev) =>
            p.children.some((c) => c.id === prev) ? prev : (p.children[0]?.id ?? ''),
          );
        }
        if (role === 'governing_board' || role === 'headteacher') {
          const g = await apiFetch<GovernanceSummary>('/api/governance/summary');
          setGov(g);
        }
        if (role === 'headteacher') {
          const au = await apiFetch<{ entries: AuditEntry[] }>('/api/audit');
          setAudit(au.entries);
        }
      } catch (e) {
        setMessage({
          type: 'error',
          text: e instanceof Error ? e.message : 'Failed to load data',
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
        await loadRoleData(u, role);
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
      loadRoleData(user, activeRole, selectedAssessment?.id);
    }, 5000);
    return () => clearInterval(id);
  }, [autoRefresh, user, activeRole, selectedAssessment?.id, loadRoleData]);

  async function flashAction(fn: () => Promise<string>) {
    setMessage(null);
    try {
      const text = await fn();
      setMessage({ type: 'ok', text });
      if (user) await loadRoleData(user, activeRole, selectedAssessment?.id);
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
    setMessage(null);
    if (user) await loadRoleData(user, next);
  }

  if (loading || !user) {
    return (
      <main className="container">
        <div className="card">Loading demo workspace…</div>
      </main>
    );
  }

  const activeChild = children.find((c) => c.id === selectedChildId) ?? children[0];
  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const lateCount = attendance.filter((a) => a.status === 'late').length;
  const absentCount = attendance.filter((a) => a.status === 'absent').length;

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <School size={22} />
            <div>
              <strong>GGV Academy</strong>
              <small>
                {user.fullName} · {ROLE_LABELS[activeRole] ?? activeRole}
              </small>
            </div>
          </div>

          {user.roles.length > 1 && (
            <div className="pill-tabs" aria-label="Switch active role workspace">
              {user.roles.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`pill-tab ${activeRole === r ? 'active' : ''}`}
                  onClick={() => switchRole(r)}
                >
                  {ROLE_LABELS[r] ?? r}
                </button>
              ))}
            </div>
          )}

          <div className="topbar-actions">
            <label style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              Auto-refresh
            </label>
            <button
              type="button"
              className="btn btn-sm btn-ghost-dark"
              onClick={() => loadRoleData(user, activeRole, selectedAssessment?.id)}
            >
              <RefreshCw size={13} /> Refresh
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost-dark"
              onClick={() => {
                setToken(null);
                router.replace('/login');
              }}
            >
              <LogOut size={13} /> Sign out
            </button>
          </div>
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

        {/* HEADTEACHER: Reset Demo bar */}
        {activeRole === 'headteacher' && (
          <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <strong>Headteacher Controls</strong>
              <p className="muted">Publish locked results, monitor live audit trail, or reset the pitch demo.</p>
            </div>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (confirm('Reset demo database back to the clean pitch seed?')) {
                  flashAction(async () => {
                    await apiFetch('/api/demo/reset', { method: 'POST' });
                    return 'Demo database reset to clean synthetic seed.';
                  });
                }
              }}
            >
              <RotateCcw size={14} /> Reset Demo
            </button>
          </div>
        )}

        {/* GOVERNING BOARD & HEADTEACHER: Aggregated KPIs */}
        {(activeRole === 'governing_board' || activeRole === 'headteacher') && gov && (
          <section className="card">
            <div className="card-head">
              <div>
                <h2>
                  {activeRole === 'governing_board'
                    ? 'Governing Board — Aggregated Overview'
                    : 'Whole-school snapshot'}
                </h2>
                <p className="muted">{gov.note}</p>
              </div>
            </div>
            <div className="kpi-grid">
              <div className="kpi">
                <div className="kpi-label">Total pupils</div>
                <div className="kpi-value">{gov.attendance.total}</div>
              </div>
              <div className="kpi">
                <div className="kpi-label">Present today</div>
                <div className="kpi-value" style={{ color: '#166534' }}>
                  {gov.attendance.present}
                </div>
              </div>
              <div className="kpi">
                <div className="kpi-label">Late</div>
                <div className="kpi-value" style={{ color: '#92400e' }}>
                  {gov.attendance.late}
                </div>
              </div>
              <div className="kpi">
                <div className="kpi-label">Absent</div>
                <div className="kpi-value" style={{ color: '#991b1b' }}>
                  {gov.attendance.absent}
                </div>
              </div>
            </div>

            <div className="table-wrap" style={{ marginTop: 14 }}>
              <table>
                <thead>
                  <tr>
                    <th>Phase</th>
                    <th>Pupils</th>
                    <th>Attending (Present + Late)</th>
                    <th>Attendance %</th>
                  </tr>
                </thead>
                <tbody>
                  {gov.attendanceByPhase.map((row) => (
                    <tr key={row.phase}>
                      <td><strong>{row.phase}</strong></td>
                      <td>{row.pupil_count}</td>
                      <td>{row.attending}</td>
                      <td>
                        {row.pupil_count > 0
                          ? `${Math.round((row.attending / row.pupil_count) * 100)}%`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 14 }}>
              <div>
                <p className="muted" style={{ marginBottom: 4 }}><strong>Published grade counts</strong></p>
                <div className="row-actions">
                  {gov.publishedGradeCounts.map((g) => (
                    <span key={g.grade} className="badge badge-published">
                      {g.grade}: {g.count}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="muted" style={{ marginBottom: 4 }}><strong>Assessment statuses</strong></p>
                <div className="row-actions">
                  {gov.assessmentStatusCounts.map((s) => (
                    <span key={s.status} className={`badge badge-${s.status}`}>
                      {s.status}: {s.count}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* STAFF: Attendance register */}
        {(activeRole === 'classroom_teacher' || activeRole === 'deputy_head') && (
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Today&apos;s Attendance Register</h2>
                <p className="muted">
                  Present: {presentCount} · Late: {lateCount} · Absent: {absentCount}
                </p>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Pupil</th>
                    <th>Class</th>
                    <th>Status</th>
                    <th>Mark</th>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* STAFF: Assessments & Draft -> Submitted -> Locked -> Published */}
        {(activeRole === 'classroom_teacher' ||
          activeRole === 'deputy_head' ||
          activeRole === 'headteacher') && (
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Assessments &amp; Results Workflow</h2>
                <p className="muted">Draft → Submitted (Teacher) → Locked (Deputy/Head) → Published (Headteacher).</p>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Assessment</th>
                    <th>Class</th>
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
                            borderColor: selectedAssessment?.id === a.id ? '#173a7a' : undefined,
                          }}
                          onClick={() => {
                            setSelectedAssessment(a);
                            loadRoleData(user, activeRole, a.id);
                          }}
                        >
                          {a.title}
                        </button>
                      </td>
                      <td>{a.class_name}</td>
                      <td>
                        <span className={`badge badge-${a.status}`}>{a.status}</span>
                      </td>
                      <td>
                        <div className="row-actions">
                          {activeRole === 'classroom_teacher' && a.status === 'draft' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() =>
                                flashAction(async () => {
                                  await apiFetch(`/api/assessments/${a.id}/submit`, {
                                    method: 'POST',
                                  });
                                  return `${a.title} submitted for locking.`;
                                })
                              }
                            >
                              <Send size={13} /> Submit
                            </button>
                          )}
                          {(activeRole === 'deputy_head' || activeRole === 'headteacher') &&
                            a.status === 'submitted' && (
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={() =>
                                  flashAction(async () => {
                                    await apiFetch(`/api/assessments/${a.id}/lock`, {
                                      method: 'POST',
                                    });
                                    return `${a.title} locked.`;
                                  })
                                }
                              >
                                <Lock size={13} /> Lock
                              </button>
                            )}
                          {activeRole === 'headteacher' && a.status === 'locked' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-success"
                              onClick={() =>
                                flashAction(async () => {
                                  await apiFetch(`/api/assessments/${a.id}/publish`, {
                                    method: 'POST',
                                  });
                                  return `${a.title} published to parents!`;
                                })
                              }
                            >
                              <CheckCircle2 size={13} /> Publish
                            </button>
                          )}
                          {activeRole === 'headteacher' &&
                            (a.status === 'locked' || a.status === 'published') && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() =>
                                  flashAction(async () => {
                                    await apiFetch(`/api/assessments/${a.id}/unlock`, {
                                      method: 'POST',
                                      body: JSON.stringify({ reason: 'Reopened during demo' }),
                                    });
                                    return `${a.title} unlocked back to draft.`;
                                  })
                                }
                              >
                                <Unlock size={13} /> Unlock
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedAssessment && results.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <h3 style={{ fontSize: 14, marginBottom: 8 }}>
                  Results: {selectedAssessment.title}{' '}
                  <span className={`badge badge-${selectedAssessment.status}`}>
                    {selectedAssessment.status}
                  </span>
                </h3>
                <div className="table-wrap">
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
                            {activeRole === 'classroom_teacher' && r.status === 'draft' ? (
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

        {/* PARENT VIEW: Own linked children & PUBLISHED results only */}
        {activeRole === 'parent' && (
          <section className="card">
            <div className="card-head">
              <div>
                <h2>My Children (Parent View)</h2>
                <p className="muted">
                  Only your own linked child(ren) and <strong>published</strong> results appear here.
                  Draft, submitted, and locked results stay hidden.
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

        {/* HEADTEACHER: Audit Log */}
        {activeRole === 'headteacher' && (
          <section className="card">
            <div className="card-head">
              <div>
                <h2>
                  <ShieldAlert size={16} style={{ verticalAlign: -3, marginRight: 6 }} />
                  Immutable Audit Log
                </h2>
                <p className="muted">Append-only record of every action taken in this demo.</p>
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
                        {new Date(entry.occurred_at).toLocaleTimeString()}
                      </td>
                      <td>{entry.actor_email}</td>
                      <td><code>{entry.action}</code></td>
                      <td>{entry.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </>
  );
}
