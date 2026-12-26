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

const unlockSchema = z.object({
  reason: z.string().min(1).max(300).optional().default('Returned for review'),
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
    const res = await pool.query<{
      id: string;
      email: string;
      full_name: string;
      password_hash: string;
      roles: string[];
      class_names: string[];
    }>(
      `SELECT id, email, full_name, password_hash, roles, class_names
       FROM users WHERE lower(email) = lower($1)`,
      [email],
    );
    if (res.rowCount === 0) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const row = res.rows[0];
    if (row.password_hash !== hashDemoPassword(password)) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const user = {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      roles: row.roles,
      classNames: row.class_names,
    };
    return { token: signToken(user), user };
  }

  @Get('auth/me')
  async me(@Req() req: Request) {
    const user = await getAuthUser(req);
    return { user };
  }

  // ---------- Attendance ----------
  @Get('attendance')
  async listAttendance(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher', 'deputy_head', 'classroom_teacher']);

    const isLeader = hasAnyRole(user, ['headteacher', 'deputy_head']);
    const params: unknown[] = [];
    let where = '';
    if (!isLeader) {
      params.push(user.classNames);
      where = `WHERE p.class_name = ANY($1::text[])`;
    }

    const res = await pool.query(
      `SELECT p.id AS pupil_id, p.full_name, p.class_name, p.year_group,
              COALESCE(a.status, 'present') AS status, a.updated_at
       FROM pupils p
       LEFT JOIN attendance a
         ON a.pupil_id = p.id AND a.register_date = CURRENT_DATE
       ${where}
       ORDER BY p.class_name DESC, p.full_name ASC`,
      params,
    );
    return { date: new Date().toISOString().slice(0, 10), entries: res.rows };
  }

  @Post('attendance')
  async markAttendance(@Req() req: Request, @Body() body: unknown) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher', 'deputy_head', 'classroom_teacher']);

    const parsed = attendanceSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Invalid attendance payload');
    }
    const { pupilId, status } = parsed.data;

    const pupilRes = await pool.query<{ full_name: string; class_name: string }>(
      `SELECT full_name, class_name FROM pupils WHERE id = $1`,
      [pupilId],
    );
    if (pupilRes.rowCount === 0) {
      throw new NotFoundException('Pupil not found');
    }
    const pupil = pupilRes.rows[0];
    const isLeader = hasAnyRole(user, ['headteacher', 'deputy_head']);
    if (!isLeader && !user.classNames.includes(pupil.class_name)) {
      throw new ForbiddenException('You can only mark your own class register');
    }

    await pool.query(
      `INSERT INTO attendance (pupil_id, register_date, status, recorded_by, updated_at)
       VALUES ($1, CURRENT_DATE, $2, $3, now())
       ON CONFLICT (pupil_id, register_date)
       DO UPDATE SET status = EXCLUDED.status, recorded_by = EXCLUDED.recorded_by, updated_at = now()`,
      [pupilId, status, user.id],
    );
    await logAudit(
      user.email,
      user.roles,
      'attendance.mark',
      `${pupil.full_name} (${pupil.class_name}) marked ${status}`,
    );
    return { ok: true, pupilId, status };
  }

  // ---------- Assessments & Results ----------
  @Get('assessments')
  async listAssessments(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher', 'deputy_head', 'classroom_teacher']);

    const isLeader = hasAnyRole(user, ['headteacher', 'deputy_head']);
    const params: unknown[] = [];
    let where = '';
    if (!isLeader) {
      params.push(user.classNames);
      where = `WHERE a.class_name = ANY($1::text[])`;
    }

    const res = await pool.query(
      `SELECT a.id, a.title, a.subject, a.class_name, a.status,
              a.created_by, a.locked_by, a.published_by, a.updated_at,
              (SELECT count(*)::int FROM results r WHERE r.assessment_id = a.id) AS result_count
       FROM assessments a
       ${where}
       ORDER BY a.updated_at DESC, a.title ASC`,
      params,
    );
    return { assessments: res.rows };
  }

  @Get('assessments/:id/results')
  async listResults(@Req() req: Request, @Param('id') id: string) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher', 'deputy_head', 'classroom_teacher']);

    const aRes = await pool.query<{ class_name: string; status: string; title: string }>(
      `SELECT class_name, status, title FROM assessments WHERE id = $1`,
      [id],
    );
    if (aRes.rowCount === 0) {
      throw new NotFoundException('Assessment not found');
    }
    const assessment = aRes.rows[0];
    const isLeader = hasAnyRole(user, ['headteacher', 'deputy_head']);
    if (!isLeader && !user.classNames.includes(assessment.class_name)) {
      throw new ForbiddenException('Not assigned to this class');
    }

    const rRes = await pool.query(
      `SELECT r.id, r.assessment_id, r.pupil_id, p.full_name, p.class_name,
              r.grade, r.comment, r.status, r.recorded_by, r.updated_at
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
    if (!parsed.success) {
      throw new BadRequestException('Invalid grade or comment');
    }

    const res = await pool.query<{
      status: string;
      class_name: string;
      full_name: string;
    }>(
      `SELECT r.status, p.class_name, p.full_name
       FROM results r
       JOIN pupils p ON p.id = r.pupil_id
       WHERE r.id = $1`,
      [id],
    );
    if (res.rowCount === 0) {
      throw new NotFoundException('Result not found');
    }
    const row = res.rows[0];
    if (!user.classNames.includes(row.class_name)) {
      throw new ForbiddenException('You can only edit your own class results');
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
      user.email,
      user.roles,
      'result.edit_draft',
      `${row.full_name}: set draft grade to ${parsed.data.grade}`,
    );
    return { ok: true };
  }

  @Post('assessments/:id/submit')
  async submitAssessment(@Req() req: Request, @Param('id') id: string) {
    const user = await getAuthUser(req);
    requireRole(user, ['classroom_teacher']);

    const aRes = await pool.query<{ title: string; class_name: string; status: string }>(
      `SELECT title, class_name, status FROM assessments WHERE id = $1`,
      [id],
    );
    if (aRes.rowCount === 0) throw new NotFoundException('Assessment not found');
    const a = aRes.rows[0];
    if (!user.classNames.includes(a.class_name)) {
      throw new ForbiddenException('Not assigned to this class');
    }
    if (a.status !== 'draft') {
      throw new BadRequestException('Only draft assessments can be submitted');
    }

    await pool.query(
      `UPDATE assessments SET status = 'submitted', updated_at = now() WHERE id = $1`,
      [id],
    );
    await pool.query(
      `UPDATE results SET status = 'submitted', updated_at = now() WHERE assessment_id = $1`,
      [id],
    );
    await logAudit(user.email, user.roles, 'assessment.submit', `${a.title} submitted for locking`);
    return { ok: true, status: 'submitted' };
  }

  @Post('assessments/:id/lock')
  async lockAssessment(@Req() req: Request, @Param('id') id: string) {
    const user = await getAuthUser(req);
    requireRole(user, ['deputy_head', 'headteacher']);

    const aRes = await pool.query<{ title: string; status: string; created_by: string | null }>(
      `SELECT title, status, created_by FROM assessments WHERE id = $1`,
      [id],
    );
    if (aRes.rowCount === 0) throw new NotFoundException('Assessment not found');
    const a = aRes.rows[0];
    if (a.status !== 'submitted') {
      throw new BadRequestException('Only submitted assessments can be locked');
    }

    // Block self-approval
    const selfRes = await pool.query(
      `SELECT 1 FROM results WHERE assessment_id = $1 AND recorded_by = $2 LIMIT 1`,
      [id, user.id],
    );
    if ((selfRes.rowCount ?? 0) > 0 || a.created_by === user.id) {
      throw new ForbiddenException('Self-approval blocked: you cannot lock results you recorded');
    }

    await pool.query(
      `UPDATE assessments SET status = 'locked', locked_by = $1, updated_at = now() WHERE id = $2`,
      [user.id, id],
    );
    await pool.query(
      `UPDATE results SET status = 'locked', locked_by = $1, updated_at = now() WHERE assessment_id = $2`,
      [user.id, id],
    );
    await logAudit(user.email, user.roles, 'assessment.lock', `${a.title} locked`);
    return { ok: true, status: 'locked' };
  }

  @Post('assessments/:id/publish')
  async publishAssessment(@Req() req: Request, @Param('id') id: string) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher']);

    const aRes = await pool.query<{ title: string; status: string; created_by: string | null }>(
      `SELECT title, status, created_by FROM assessments WHERE id = $1`,
      [id],
    );
    if (aRes.rowCount === 0) throw new NotFoundException('Assessment not found');
    const a = aRes.rows[0];
    if (a.status !== 'locked') {
      throw new BadRequestException('Assessment must be locked before publishing');
    }

    const selfRes = await pool.query(
      `SELECT 1 FROM results WHERE assessment_id = $1 AND recorded_by = $2 LIMIT 1`,
      [id, user.id],
    );
    if ((selfRes.rowCount ?? 0) > 0 || a.created_by === user.id) {
      throw new ForbiddenException('Self-approval blocked: you cannot publish results you recorded');
    }

    await pool.query(
      `UPDATE assessments SET status = 'published', published_by = $1, updated_at = now() WHERE id = $2`,
      [user.id, id],
    );
    await pool.query(
      `UPDATE results SET status = 'published', published_by = $1, updated_at = now() WHERE assessment_id = $2`,
      [user.id, id],
    );
    await logAudit(user.email, user.roles, 'assessment.publish', `${a.title} published to parents`);
    return { ok: true, status: 'published' };
  }

  @Post('assessments/:id/unlock')
  async unlockAssessment(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher']);

    const parsed = unlockSchema.safeParse(body ?? {});
    const reason = parsed.success ? parsed.data.reason : 'Returned for review';

    const aRes = await pool.query<{ title: string; status: string }>(
      `SELECT title, status FROM assessments WHERE id = $1`,
      [id],
    );
    if (aRes.rowCount === 0) throw new NotFoundException('Assessment not found');
    const a = aRes.rows[0];
    if (a.status !== 'locked' && a.status !== 'published') {
      throw new BadRequestException('Only locked or published assessments can be unlocked');
    }

    await pool.query(
      `UPDATE assessments
       SET status = 'draft', locked_by = NULL, published_by = NULL, updated_at = now()
       WHERE id = $1`,
      [id],
    );
    await pool.query(
      `UPDATE results
       SET status = 'draft', locked_by = NULL, published_by = NULL, updated_at = now()
       WHERE assessment_id = $1`,
      [id],
    );
    await logAudit(user.email, user.roles, 'assessment.unlock', `${a.title} unlocked -> draft (${reason})`);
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
              COALESCE(a.status, 'present') AS attendance_status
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
      // Strictly PUBLISHED results only — even if the user also holds classroom_teacher!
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

  // ---------- Governing Board (aggregated counts only — NO pupil names) ----------
  @Get('governance/summary')
  async governanceSummary(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['governing_board', 'headteacher']);

    const att = await pool.query<{
      total: number;
      present: number;
      late: number;
      absent: number;
    }>(
      `SELECT
         count(*)::int AS total,
         count(*) FILTER (WHERE COALESCE(a.status, 'present') = 'present')::int AS present,
         count(*) FILTER (WHERE a.status = 'late')::int AS late,
         count(*) FILTER (WHERE a.status = 'absent')::int AS absent
       FROM pupils p
       LEFT JOIN attendance a
         ON a.pupil_id = p.id AND a.register_date = CURRENT_DATE`,
    );

    const byPhase = await pool.query(
      `SELECT p.phase,
              count(*)::int AS pupil_count,
              count(*) FILTER (WHERE COALESCE(a.status, 'present') IN ('present','late'))::int AS attending
       FROM pupils p
       LEFT JOIN attendance a
         ON a.pupil_id = p.id AND a.register_date = CURRENT_DATE
       GROUP BY p.phase
       ORDER BY p.phase ASC`,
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
      note: 'Aggregated counts only — zero individual pupil names or notes.',
      attendance: att.rows[0],
      attendanceByPhase: byPhase.rows,
      publishedGradeCounts: pubGrades.rows,
      assessmentStatusCounts: assessmentCounts.rows,
    };
  }

  // ---------- Audit Log ----------
  @Get('audit')
  async listAudit(@Req() req: Request) {
    const user = await getAuthUser(req);
    requireRole(user, ['headteacher']);

    const res = await pool.query(
      `SELECT id, occurred_at, actor_email, actor_roles, action, detail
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
