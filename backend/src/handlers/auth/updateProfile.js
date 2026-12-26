const { GetCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, TABLES } = require('../../lib/dynamoClient');
const { requireAuth } = require('../../lib/auth');
const { createPresignedDownloadUrl, deleteObject } = require('../../lib/s3Client');
const { logAuditEvent } = require('../../lib/auditLogger');
const { isValidAcademicLevel, normalizeAcademicLevel } = require('../../lib/academicLevels');
const { ok, badRequest, notFound, handleError, parseBody } = require('../../lib/response');

const VALID_THEMES = ['light', 'neon', 'ocean', 'royal'];
const VALID_AUTOSAVE = [1000, 3000, 5000];
const VALID_FONT_SIZES = ['normal', 'large', 'xlarge'];
const VALID_LAYOUTS = ['grid', 'list'];
const VALID_SECTION_ORDERS = ['exams_first', 'results_first'];

exports.handler = async (event) => {
  try {
    const decoded = requireAuth(event);
    const body = parseBody(event);

    const existingRes = await docClient.send(
      new GetCommand({
        TableName: TABLES.USERS,
        Key: { userId: decoded.userId },
      })
    );

    const existing = existingRes.Item;
    if (!existing) {
      return notFound('User account not found.');
    }

    const name = body.name !== undefined ? String(body.name).trim() : existing.name;
    if (!name) {
      return badRequest('Name cannot be empty.');
    }

    const phone = body.phone !== undefined ? String(body.phone || '').trim() : (existing.phone || '');
    const studentCode =
      body.studentCode !== undefined
        ? String(body.studentCode || '').trim()
        : (existing.studentCode || '');
    const bio = body.bio !== undefined ? String(body.bio || '').trim().slice(0, 300) : (existing.bio || '');
    const avatarS3Key =
      body.avatarS3Key !== undefined
        ? (body.avatarS3Key ? String(body.avatarS3Key).trim() : null)
        : (existing.avatarS3Key || null);

    if (existing.avatarS3Key && body.avatarS3Key !== undefined && existing.avatarS3Key !== avatarS3Key) {
      await deleteObject(existing.avatarS3Key).catch(() => null);
    }

    let academicLevel = existing.academicLevel || null;
    if (body.academicLevel !== undefined) {
      if (body.academicLevel === null || body.academicLevel === '') {
        academicLevel = null;
      } else if (!isValidAcademicLevel(body.academicLevel)) {
        return badRequest('academicLevel must be grade_9, grade_10, grade_11, grade_12, or university.');
      } else {
        academicLevel = normalizeAcademicLevel(body.academicLevel);
      }
    }

    const universityYear =
      academicLevel === 'university'
        ? body.universityYear !== undefined
          ? body.universityYear
            ? String(body.universityYear).trim()
            : null
          : existing.universityYear || null
        : null;

    const department =
      academicLevel === 'university'
        ? body.department !== undefined
          ? body.department
            ? String(body.department).trim()
            : null
          : existing.department || null
        : null;

    const prevPrefs = existing.preferences || {};
    const incomingPrefs = body.preferences && typeof body.preferences === 'object' ? body.preferences : {};
    const nextTheme = VALID_THEMES.includes(incomingPrefs.theme)
      ? incomingPrefs.theme
      : prevPrefs.theme || 'neon';
    const nextAutoSaveMs = VALID_AUTOSAVE.includes(Number(incomingPrefs.autoSaveMs))
      ? Number(incomingPrefs.autoSaveMs)
      : prevPrefs.autoSaveMs || 1000;
    const nextFontSize = VALID_FONT_SIZES.includes(incomingPrefs.examFontSize)
      ? incomingPrefs.examFontSize
      : prevPrefs.examFontSize || 'normal';
    const nextLayout = VALID_LAYOUTS.includes(incomingPrefs.dashboardLayout)
      ? incomingPrefs.dashboardLayout
      : prevPrefs.dashboardLayout || 'grid';
    const nextSectionOrder = VALID_SECTION_ORDERS.includes(incomingPrefs.sectionOrder)
      ? incomingPrefs.sectionOrder
      : prevPrefs.sectionOrder || 'exams_first';

    const rawTarget =
      incomingPrefs.targetScore !== undefined
        ? Number(incomingPrefs.targetScore)
        : Number(prevPrefs.targetScore ?? 80);
    const nextTargetScore =
      Number.isFinite(rawTarget) && rawTarget >= 50 && rawTarget <= 100 ? Math.round(rawTarget) : 80;

    const preferences = {
      theme: nextTheme,
      videoBackground:
        incomingPrefs.videoBackground !== undefined
          ? Boolean(incomingPrefs.videoBackground)
          : prevPrefs.videoBackground !== false,
      autoSaveMs: nextAutoSaveMs,
      examFontSize: nextFontSize,
      targetScore: nextTargetScore,
      dashboardLayout: nextLayout,
      sectionOrder: nextSectionOrder,
      showStats:
        incomingPrefs.showStats !== undefined
          ? Boolean(incomingPrefs.showStats)
          : prevPrefs.showStats !== false,
      showRecentSubmissions:
        incomingPrefs.showRecentSubmissions !== undefined
          ? Boolean(incomingPrefs.showRecentSubmissions)
          : prevPrefs.showRecentSubmissions !== false,
      notificationsEnabled:
        incomingPrefs.notificationsEnabled !== undefined
          ? Boolean(incomingPrefs.notificationsEnabled)
          : prevPrefs.notificationsEnabled !== false,
      keyboardShortcuts:
        incomingPrefs.keyboardShortcuts !== undefined
          ? Boolean(incomingPrefs.keyboardShortcuts)
          : prevPrefs.keyboardShortcuts !== false,
      confirmBeforeSubmit:
        incomingPrefs.confirmBeforeSubmit !== undefined
          ? Boolean(incomingPrefs.confirmBeforeSubmit)
          : prevPrefs.confirmBeforeSubmit !== false,
      soundAlerts:
        incomingPrefs.soundAlerts !== undefined
          ? Boolean(incomingPrefs.soundAlerts)
          : prevPrefs.soundAlerts !== false,
      defaultLevelFilter:
        incomingPrefs.defaultLevelFilter === 'all' || incomingPrefs.defaultLevelFilter === 'my_level'
          ? incomingPrefs.defaultLevelFilter
          : prevPrefs.defaultLevelFilter || 'my_level',
      showSavedFirst:
        incomingPrefs.showSavedFirst !== undefined
          ? Boolean(incomingPrefs.showSavedFirst)
          : Boolean(prevPrefs.showSavedFirst),
      timerAlerts:
        incomingPrefs.timerAlerts !== undefined
          ? Boolean(incomingPrefs.timerAlerts)
          : prevPrefs.timerAlerts !== false,
    };

    const updatedAt = new Date().toISOString();

    const updateRes = await docClient.send(
      new UpdateCommand({
        TableName: TABLES.USERS,
        Key: { userId: decoded.userId },
        UpdateExpression:
          'SET #name = :name, phone = :phone, studentCode = :code, bio = :bio, avatarS3Key = :avatar, academicLevel = :lvl, universityYear = :uy, department = :dept, preferences = :prefs, updatedAt = :updatedAt',
        ExpressionAttributeNames: { '#name': 'name' },
        ExpressionAttributeValues: {
          ':name': name,
          ':phone': phone,
          ':code': studentCode,
          ':bio': bio,
          ':avatar': avatarS3Key,
          ':lvl': academicLevel,
          ':uy': universityYear,
          ':dept': department,
          ':prefs': preferences,
          ':updatedAt': updatedAt,
        },
        ReturnValues: 'ALL_NEW',
      })
    );

    await logAuditEvent({
      entityId: decoded.userId,
      action: 'PROFILE_UPDATED',
      actorId: decoded.userId,
      actorRole: decoded.role,
      details: { academicLevel, theme: preferences.theme, sectionOrder: preferences.sectionOrder },
    });

    const updated = updateRes.Attributes;
    const avatarUrl = updated.avatarS3Key
      ? await createPresignedDownloadUrl(updated.avatarS3Key).catch(() => null)
      : null;

    return ok({
      user: {
        userId: updated.userId,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        phone: updated.phone || '',
        studentCode: updated.studentCode || '',
        bio: updated.bio || '',
        avatarS3Key: updated.avatarS3Key || null,
        avatarUrl,
        academicLevel: updated.academicLevel || null,
        universityYear: updated.universityYear || null,
        department: updated.department || null,
        preferences: updated.preferences || preferences,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (err) {
    return handleError(err);
  }
};
