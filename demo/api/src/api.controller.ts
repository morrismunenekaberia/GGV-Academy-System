import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { z } from 'zod';
import { logAudit, pool } from './db';
import {
  getAuthUser,
  hasAnyRole,
  hashDemoPassword,
  isAssignedToSubject,
  loadUserById,
  requireRole,
  signToken,
} from './auth';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const attendanceSchema = z.object({
  pupilId: z.string().uuid(),
  status: z.enum(['present', 'late', 'absent']),
});

const updateResultSchema = z.object({
  grade: z.enum(['Emerging', 'Expected', 'Greater Depth']),
  comment: z.string().max(300).optional().default(''),
});

const returnSchema = z.object({
  reason: z.string().trim().min(1, 'Please provide a reason').max(300),
});

@Controller('api')
export class ApiController {
  @Get('health')
  async health() {
    await pool.query('SELECT 1');
    return { status: 'ok' };
  }

  // ---------- Auth ----------
  @Post('auth/login')
  async login(@Body() body: unknown) {
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Valid email and password are required');
    }
    const { email, password } = parsed.data;
    const res = await pool.query<{ id: string; password_hash: string }>(
      `SELECT id, password_hash FROM users WHERE lower(email) = lower($1)`,
      [email],
    );
    if (res.rowCount === 0 || res.rows[0].password_hash !== hashDemoPassword(password)) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const user = await loadUserById(res.rows[0].id);
    if (!user) throw new UnauthorizedException('User not found');
    return { token: signToken(user), user };
  }

  @Get('auth/me')
  async me(@Req() req: Request) {
    const user = await getAuthUser(req);
    return { user };
  }

  // ---------- Attendance (Class teacher marks homeroom ONLY; Head/Deputy read-only) ----------
  @Get('attendance')
  async listAttendance(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher', 'deputy_head', 'classroom_teacher']);

    const isLeader = hasAnyRole(user, ['headteacher', 'deputy_head']);
    const params: unknown[] = [];
    let where = '';
    if (!isLeader) {
      if (!user.homeroomClass) {
        return { date: new Date().toISOString().slice(0, 10), canMark: false, entries: [] };
      }
      params.push(user.homeroomClass);
      where = `WHERE p.class_name = $1`;
    }

    const res = await pool.query(
      `SELECT p.id AS pupil_id, p.full_name, p.class_name, p.year_group,
              COALESCE(a.status, 'unmarked') AS status, a.updated_at
       FROM pupils p
       LEFT JOIN attendance a
         ON a.pupil_id = p.id AND a.register_date = CURRENT_DATE
       ${where}
       ORDER BY p.class_name DESC, p.full_name ASC`,
      params,
    );
    return {
      date: new Date().toISOString().slice(0, 10),
      canMark: hasAnyRole(user, ['classroom_teacher']) && Boolean(user.homeroomClass),
      homeroomClass: user.homeroomClass,
      entries: res.rows,
    };
  }

  @Post('attendance')
  async markAttendance(@Req() req: Request, @Body() body: unknown) {
    const user = await getAuthUser(req);
    // Only the assigned homeroom class teacher may mark attendance (Deputy & Head are read-only)
    requireRole(user, ['classroom_teacher']);

    const parsed = attendanceSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Invalid attendance payload');
    }
    const { pupilId, status } = parsed.data;

    const pupilRes = await pool.query<{ full_name: string; class_name: string }>(
      `SELECT full_name, class_name FROM pupils WHERE id = $1`,
      [pupilId],
    );
    if (pupilRes.rowCount === 0) throw new NotFoundException('Pupil not found');
    const pupil = pupilRes.rows[0];

    if (!user.homeroomClass || user.homeroomClass !== pupil.class_name) {
      throw new ForbiddenException(
        'Only the assigned homeroom class teacher can mark attendance for this class',
      );
    }

    await pool.query(
      `INSERT INTO attendance (pupil_id, register_date, status, recorded_by, updated_at)
       VALUES ($1, CURRENT_DATE, $2, $3, now())
       ON CONFLICT (pupil_id, register_date)
       DO UPDATE SET status = EXCLUDED.status, recorded_by = EXCLUDED.recorded_by, updated_at = now()`,
      [pupilId, status, user.id],
    );
    await logAudit(
      user.fullName,
      user.email,
      user.roles,
      'attendance.mark',
      `${pupil.full_name} (${pupil.class_name}) marked ${status}`,
    );
    return { ok: true, pupilId, status };
  }

  @Post('attendance/mark-all-present')
  async markAllPresent(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['classroom_teacher']);
    if (!user.homeroomClass) {
      throw new ForbiddenException('You are not assigned as a homeroom class teacher');
    }

    const res = await pool.query(
      `INSERT INTO attendance (pupil_id, register_date, status, recorded_by, updated_at)
       SELECT p.id, CURRENT_DATE, 'present', $2, now()
       FROM pupils p
       WHERE p.class_name = $1
       ON CONFLICT (pupil_id, register_date)
       DO UPDATE SET status = 'present', recorded_by = EXCLUDED.recorded_by, updated_at = now()`,
      [user.homeroomClass, user.id],
    );
    await logAudit(
      user.fullName,
      user.email,
      user.roles,
      'attendance.mark_all_present',
      `Marked all ${res.rowCount ?? 0} pupils in ${user.homeroomClass} present`,
    );
    return { ok: true, count: res.rowCount ?? 0 };
  }

  // ---------- Leadership Overview (Headteacher & Deputy Head) ----------
  @Get('overview/summary')
  async overviewSummary(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher', 'deputy_head']);

    const att = await pool.query(
      `SELECT
         count(*)::int AS total,
         count(*) FILTER (WHERE a.status = 'present')::int AS present,
         count(*) FILTER (WHERE a.status = 'late')::int AS late,
         count(*) FILTER (WHERE a.status = 'absent')::int AS absent,
         count(*) FILTER (WHERE a.status IS NULL)::int AS unmarked
       FROM pupils p
       LEFT JOIN attendance a
         ON a.pupil_id = p.id AND a.register_date = CURRENT_DATE`,
    );

    const registers = await pool.query(
      `SELECT p.class_name, p.phase,
              count(*)::int AS total,
              count(a.id)::int AS marked,
              (SELECT u.full_name FROM users u WHERE u.homeroom_class = p.class_name LIMIT 1) AS teacher_name
       FROM pupils p
       LEFT JOIN attendance a
         ON a.pupil_id = p.id AND a.register_date = CURRENT_DATE
       GROUP BY p.class_name, p.phase
       ORDER BY p.class_name DESC`,
    );

    const pubGrades = await pool.query(
      `SELECT grade, count(*)::int AS count
       FROM results
       WHERE status = 'published'
       GROUP BY grade
       ORDER BY grade ASC`,
    );

    const assessmentCounts = await pool.query(
      `SELECT status, count(*)::int AS count
       FROM assessments
       GROUP BY status
       ORDER BY status ASC`,
    );

    return {
      attendance: att.rows[0],
      registers: registers.rows,
      publishedGradeCounts: pubGrades.rows,
      assessmentStatusCounts: assessmentCounts.rows,
    };
  }

  // ---------- Assessments & 3-step workflow (draft -> submitted -> published) ----------
  @Get('assessments')
  async listAssessments(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher', 'deputy_head', 'classroom_teacher']);

    const isLeader = hasAnyRole(user, ['headteacher', 'deputy_head']);
    const params: unknown[] = [];
    let where = '';
    if (!isLeader) {
      if (user.assignments.length === 0) return { assessments: [] };
      const tuples = user.assignments.map(
        (_, i) => `(a.class_name = $${i * 2 + 1} AND a.subject = $${i * 2 + 2})`,
      );
      user.assignments.forEach((t) => params.push(t.className, t.subject));
      where = `WHERE ${tuples.join(' OR ')}`;
    }

    const res = await pool.query(
      `SELECT a.id, a.title, a.subject, a.class_name, a.status,
              a.submitted_at, a.published_at, a.return_reason, a.returned_at,
              cu.full_name AS created_by_name,
              su.full_name AS submitted_by_name,
              pu.full_name AS published_by_name,
              ru.full_name AS returned_by_name,
              (SELECT count(*)::int FROM results r WHERE r.assessment_id = a.id) AS result_count
       FROM assessments a
       LEFT JOIN users cu ON cu.id = a.created_by
       LEFT JOIN users su ON su.id = a.submitted_by
       LEFT JOIN users pu ON pu.id = a.published_by
       LEFT JOIN users ru ON ru.id = a.returned_by
       ${where}
       ORDER BY
         CASE a.status WHEN 'submitted' THEN 0 WHEN 'draft' THEN 1 ELSE 2 END,
         a.updated_at DESC, a.title ASC`,
      params,
    );
    return { assessments: res.rows };
  }

  @Get('assessments/:id/results')
  async listResults(@Req() req: Request, @Param('id') id: string) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher', 'deputy_head', 'classroom_teacher']);

    const aRes = await pool.query<{ class_name: string; subject: string; status: string; title: string }>(
      `SELECT class_name, subject, status, title FROM assessments WHERE id = $1`,
      [id],
    );
    if (aRes.rowCount === 0) throw new NotFoundException('Assessment not found');
    const assessment = aRes.rows[0];
    const isLeader = hasAnyRole(user, ['headteacher', 'deputy_head']);
    if (!isLeader && !isAssignedToSubject(user, assessment.class_name, assessment.subject)) {
      throw new ForbiddenException('Not assigned to this class and subject');
    }

    const rRes = await pool.query(
      `SELECT r.id, r.assessment_id, r.pupil_id, p.full_name, p.class_name,
              r.grade, r.comment, r.status, r.updated_at
       FROM results r
       JOIN pupils p ON p.id = r.pupil_id
       WHERE r.assessment_id = $1
       ORDER BY p.full_name ASC`,
      [id],
    );
    return { assessment, results: rRes.rows };
  }

  @Put('results/:id')
  async updateResult(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const user = await getAuthUser(req);
    requireRole(user, ['classroom_teacher']);

    const parsed = updateResultSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid grade or comment');

    const res = await pool.query<{
      status: string;
      class_name: string;
      subject: string;
      full_name: string;
    }>(
      `SELECT r.status, a.class_name, a.subject, p.full_name
       FROM results r
       JOIN assessments a ON a.id = r.assessment_id
       JOIN pupils p ON p.id = r.pupil_id
       WHERE r.id = $1`,
      [id],
    );
    if (res.rowCount === 0) throw new NotFoundException('Result not found');
    const row = res.rows[0];

    if (!isAssignedToSubject(user, row.class_name, row.subject)) {
      throw new ForbiddenException('You can only edit results for your assigned class and subject');
    }
    if (row.status !== 'draft') {
      throw new ForbiddenException('Only draft results can be edited');
    }

    await pool.query(
      `UPDATE results
       SET grade = $1, comment = $2, recorded_by = $3, updated_at = now()
       WHERE id = $4`,
      [parsed.data.grade, parsed.data.comment, user.id, id],
    );
    await logAudit(
      user.fullName,
      user.email,
      user.roles,
      'result.edit_draft',
      `${row.full_name} (${row.class_name} ${row.subject}): draft grade set to ${parsed.data.grade}`,
    );
    return { ok: true };
  }

  @Post('assessments/:id/submit')
  async submitAssessment(@Req() req: Request, @Param('id') id: string) {
    const user = await getAuthUser(req);
    requireRole(user, ['classroom_teacher']);

    const aRes = await pool.query<{ title: string; class_name: string; subject: string; status: string }>(
      `SELECT title, class_name, subject, status FROM assessments WHERE id = $1`,
      [id],
    );
    if (aRes.rowCount === 0) throw new NotFoundException('Assessment not found');
    const a = aRes.rows[0];
    if (!isAssignedToSubject(user, a.class_name, a.subject)) {
      throw new ForbiddenException('Not assigned to this class and subject');
    }
    if (a.status !== 'draft') {
      throw new BadRequestException('Only draft assessments can be submitted');
    }

    await pool.query(
      `UPDATE assessments
       SET status = 'submitted', submitted_by = $1, submitted_at = now(),
           return_reason = NULL, returned_by = NULL, returned_at = NULL, updated_at = now()
       WHERE id = $2`,
      [user.id, id],
    );
    await pool.query(
      `UPDATE results SET status = 'submitted', updated_at = now() WHERE assessment_id = $1`,
      [id],
    );
    await logAudit(
      user.fullName,
      user.email,
      user.roles,
      'assessment.submit',
      `${a.title} submitted to Headteacher for approval`,
    );
    return { ok: true, status: 'submitted' };
  }

  @Post('assessments/:id/publish')
  async publishAssessment(@Req() req: Request, @Param('id') id: string) {
    const user = await getAuthUser(req);
    // ONLY Headteacher can approve & publish results live to parents
    requireRole(user, ['headteacher']);

    const aRes = await pool.query<{ title: string; class_name: string; status: string; created_by: string | null }>(
      `SELECT title, class_name, status, created_by FROM assessments WHERE id = $1`,
      [id],
    );
    if (aRes.rowCount === 0) throw new NotFoundException('Assessment not found');
    const a = aRes.rows[0];
    if (a.status !== 'submitted') {
      throw new BadRequestException('Assessment must be submitted before publishing');
    }

    const selfRes = await pool.query(
      `SELECT 1 FROM results WHERE assessment_id = $1 AND recorded_by = $2 LIMIT 1`,
      [id, user.id],
    );
    if ((selfRes.rowCount ?? 0) > 0 || a.created_by === user.id) {
      throw new ForbiddenException('Self-approval blocked: you cannot publish results you recorded');
    }

    await pool.query(
      `UPDATE assessments
       SET status = 'published', published_by = $1, published_at = now(), updated_at = now()
       WHERE id = $2`,
      [user.id, id],
    );
    await pool.query(
      `UPDATE results SET status = 'published', published_by = $1, updated_at = now() WHERE assessment_id = $2`,
      [user.id, id],
    );

    // Notify linked parents (in-app badge) without putting grades in notification text
    await pool.query(
      `INSERT INTO notifications (user_id, title, body)
       SELECT DISTINCT pg.guardian_id,
              'New published result',
              $1 || ' is now available to view for ' || p.full_name || '.'
       FROM results r
       JOIN pupils p ON p.id = r.pupil_id
       JOIN pupil_guardians pg ON pg.pupil_id = p.id
       WHERE r.assessment_id = $2`,
      [a.title, id],
    );

    await logAudit(
      user.fullName,
      user.email,
      user.roles,
      'assessment.publish',
      `${a.title} approved & published live to parents`,
    );
    return { ok: true, status: 'published' };
  }

  @Post('assessments/:id/return')
  async returnAssessment(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher', 'deputy_head']);

    const parsed = returnSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Please provide a reason for returning this assessment');
    }

    const aRes = await pool.query<{ title: string; status: string }>(
      `SELECT title, status FROM assessments WHERE id = $1`,
      [id],
    );
    if (aRes.rowCount === 0) throw new NotFoundException('Assessment not found');
    const a = aRes.rows[0];
    if (a.status !== 'submitted' && a.status !== 'published') {
      throw new BadRequestException('Only submitted or published assessments can be returned to draft');
    }

    await pool.query(
      `UPDATE assessments
       SET status = 'draft', published_by = NULL, published_at = NULL,
           return_reason = $1, returned_by = $2, returned_at = now(), updated_at = now()
       WHERE id = $3`,
      [parsed.data.reason, user.id, id],
    );
    await pool.query(
      `UPDATE results
       SET status = 'draft', published_by = NULL, updated_at = now()
       WHERE assessment_id = $1`,
      [id],
    );
    await logAudit(
      user.fullName,
      user.email,
      user.roles,
      'assessment.return',
      `${a.title} returned to draft: "${parsed.data.reason}"`,
    );
    return { ok: true, status: 'draft' };
  }

  // ---------- Parent View (own linked children + PUBLISHED results only) ----------
  @Get('parent/children')
  async parentChildren(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['parent']);

    const childrenRes = await pool.query<{
      id: string;
      full_name: string;
      class_name: string;
      year_group: string;
      attendance_status: string;
    }>(
      `SELECT p.id, p.full_name, p.class_name, p.year_group,
              COALESCE(a.status, 'unmarked') AS attendance_status
       FROM pupil_guardians pg
       JOIN pupils p ON p.id = pg.pupil_id
       LEFT JOIN attendance a
         ON a.pupil_id = p.id AND a.register_date = CURRENT_DATE
       WHERE pg.guardian_id = $1
       ORDER BY p.class_name DESC, p.full_name ASC`,
      [user.id],
    );

    const children = [];
    for (const child of childrenRes.rows) {
      // Strictly PUBLISHED results only — even for multi-role Teacher + Parent
      const res = await pool.query(
        `SELECT r.id, a.title, a.subject, r.grade, r.comment, r.updated_at
         FROM results r
         JOIN assessments a ON a.id = r.assessment_id
         WHERE r.pupil_id = $1 AND r.status = 'published'
         ORDER BY a.subject ASC`,
        [child.id],
      );
      children.push({
        id: child.id,
        fullName: child.full_name,
        className: child.class_name,
        yearGroup: child.year_group,
        todayAttendance: child.attendance_status,
        publishedResults: res.rows,
      });
    }
    return { children };
  }

  @Get('parent/notifications')
  async parentNotifications(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['parent']);

    const res = await pool.query(
      `SELECT id, title, body, read_at, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY id DESC
       LIMIT 20`,
      [user.id],
    );
    const unreadCount = res.rows.filter((n) => !n.read_at).length;
    return { unreadCount, notifications: res.rows };
  }

  @Post('parent/notifications/read')
  async markNotificationsRead(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['parent']);
    await pool.query(
      `UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL`,
      [user.id],
    );
    return { ok: true };
  }

  // ---------- Audit Log (Headteacher & Deputy Head) ----------
  @Get('audit')
  async listAudit(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher', 'deputy_head']);

    const res = await pool.query(
      `SELECT id, occurred_at, actor_name, actor_email, actor_roles, action, detail
       FROM audit_logs
       ORDER BY id DESC
       LIMIT 100`,
    );
    return { entries: res.rows };
  }

  // ---------- Reset Demo (Headteacher only) ----------
  @Post('demo/reset')
  async resetDemo(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher']);

    const dbDir = resolve(__dirname, '../../db');
    const schemaSql = readFileSync(resolve(dbDir, 'schema.sql'), 'utf-8');
    const seedSql = readFileSync(resolve(dbDir, 'seed.sql'), 'utf-8');
    await pool.query(schemaSql);
    await pool.query(seedSql);
    return { ok: true, message: 'Demo database reset to clean synthetic seed.' };
  }
}
