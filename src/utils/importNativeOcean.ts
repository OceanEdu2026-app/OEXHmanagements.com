import {
  AdminAccount,
  AnnouncementItem,
  AttendanceRecord,
  CareLogEntry,
  CareRank,
  CareStatus,
  ClassRecord,
  HolidayRecord,
  OceanStore,
  PersonnelRecord,
  RemarkTag,
  StudentRecord,
  TextbookStatus,
  TrackType,
} from '../types/ocean';

export function stripHtmlToPlainText(html: unknown): string {
  if (!html) return '';
  return String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function fmtDateVi(input: unknown): string {
  if (!input || input === '-' || input === '?') return '';
  const s = String(input).trim();
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  return s;
}

function getTrackFromGrade(gradeId = ''): TrackType {
  const g = String(gradeId).toLowerCase();
  if (g.includes('kindy')) return 'KINDY';
  if (g.includes('kids')) return 'KIDS';
  if (g.includes('ielts')) return 'IELTS';
  return 'TEENS';
}

function getTextbookFromGrade(gradeId = ''): string {
  const g = String(gradeId).toLowerCase();
  if (g.startsWith('pre-kindy') || g.startsWith('kindy-1')) return 'My Disney Stars 1';
  if (g.startsWith('kindy-2')) return 'My Disney Stars 2';
  if (g.startsWith('kindy-3')) return 'My Disney Stars 3';
  if (g.startsWith('pre-kids')) return 'English Code Starter';
  if (g.startsWith('kids-1')) return 'English Code 1';
  if (g.startsWith('kids-2')) return 'English Code 2';
  if (g.startsWith('kids-3')) return 'English Code 3';
  if (g.startsWith('kids-4')) return 'English Code 4';
  if (g.startsWith('kids-5')) return 'English Code 5';
  if (g.startsWith('teens-1')) return 'FOCUS 1';
  if (g.startsWith('teens-2')) return 'FOCUS 2';
  if (g.startsWith('ielts')) return 'Mindset for IELTS 1';
  return 'Ocean EDU Standard';
}

function dowLabel(dow: number): string {
  const m = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  return m[dow] || 'T2';
}

function formatSchedule(slots: Array<{ dow: number; start?: string; end?: string }> = []) {
  if (!slots.length) return { label: 'Chưa xếp lịch', weekdays: [] as number[], timeRange: '' };
  const weekdays = [...new Set(slots.map((s) => Number(s.dow)))].sort(
    (a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b)
  );
  const ranges = [...new Set(slots.map((s) => `${s.start || ''}–${s.end || ''}`))];
  const timeRange = ranges[0] || '';
  if (ranges.length === 1) {
    return {
      label: `${weekdays.map(dowLabel).join(' & ')} (${timeRange})`,
      weekdays,
      timeRange,
    };
  }
  const parts = slots.map((s) => `${dowLabel(Number(s.dow))} (${s.start}–${s.end})`);
  return { label: parts.join(' · '), weekdays, timeRange };
}

function mapBookStatus(raw?: string): TextbookStatus {
  switch (raw) {
    case 'issued-paid':
      return 'Đã phát & thu phí';
    case 'issued-unpaid':
      return 'Đã phát (chưa thu)';
    case 'closed-unissued':
      return 'Đã đóng (chưa phát)';
    case 'already-have':
      return 'Đã có sách';
    case 'not-bought':
    default:
      return 'Chưa phát';
  }
}

function mapRemarkTag(tag?: string): RemarkTag {
  const valid: RemarkTag[] = ['finished', 'redo', 'issue', 'incomplete', 'absent', 'test'];
  return valid.includes(tag as RemarkTag) ? (tag as RemarkTag) : 'uncategorized';
}

function mapTagToCareMeta(tag: RemarkTag): { rank: CareRank; status: CareStatus; urgent: boolean } {
  switch (tag) {
    case 'finished':
      return { rank: 'S', status: 'Hoàn tất', urgent: false };
    case 'test':
      return { rank: 'A', status: 'Hoàn tất', urgent: false };
    case 'incomplete':
      return { rank: 'B', status: 'Đang theo dõi', urgent: false };
    case 'redo':
      return { rank: 'C', status: 'Đang theo dõi', urgent: false };
    case 'absent':
      return { rank: 'C', status: 'Đang theo dõi', urgent: false };
    case 'issue':
      return { rank: 'D', status: 'Chưa xử lý', urgent: true };
    default:
      return { rank: 'B', status: 'Đang theo dõi', urgent: false };
  }
}

function initialsFromName(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (!w.length) return 'OE';
  if (w.length === 1) return w[0].slice(0, 2).toUpperCase();
  return `${w[w.length - 2][0]}${w[w.length - 1][0]}`.toUpperCase();
}

function mapRole(r?: string): AdminAccount['role'] {
  if (r === 'admin') return 'Admin';
  if (r === 'bsa') return 'BSA';
  if (r === 'guest') return 'Guest';
  return 'Commenter';
}

/**
 * Detects whether a parsed JSON payload is a native Ocean EDU export
 * (`ocean-edu-data.json`, `ocean-edu-classes.json`, or `ocean-edu-remarks.json`)
 * and transforms/merges it cleanly into an `OceanStore`.
 */
export function tryParseNativeOceanExport(
  raw: Record<string, unknown>,
  prevStore: OceanStore
): OceanStore | null {
  // Case A: Remarks-only export (`kind: 'ocean-edu-remarks'` or `{ students: Record, archive?: Record }`)
  if (
    raw.kind === 'ocean-edu-remarks' ||
    (raw.students && !Array.isArray(raw.students) && typeof raw.students === 'object')
  ) {
    const stuMap = (raw.students || {}) as Record<string, { remarks?: Array<Record<string, unknown>> }>;
    const archMap = (raw.archive || {}) as Record<string, { remarks?: Array<Record<string, unknown>> }>;
    const existingIds = new Set(prevStore.careLogs.map((l) => l.id));
    const addedLogs: CareLogEntry[] = [];

    const ingestMap = (map: Record<string, { remarks?: Array<Record<string, unknown>> }>) => {
      for (const [stuId, entry] of Object.entries(map)) {
        const student = prevStore.students.find((s) => s.id === stuId);
        const classId = student?.classId || '';
        for (const r of entry?.remarks || []) {
          const rid = String(r.id || `${stuId}-${r.at || Math.random()}`);
          if (existingIds.has(rid)) continue;
          existingIds.add(rid);
          const tag = mapRemarkTag(String(r.tag || ''));
          const meta = mapTagToCareMeta(tag);
          const dateIso = String(r.sessionKey || '').split('|')[0] || String(r.at || '').slice(0, 10);
          const content = stripHtmlToPlainText(r.text);
          if (!content) continue;
          addedLogs.push({
            id: rid,
            studentId: stuId,
            classId,
            date: fmtDateVi(dateIso) || '27/12/2026',
            author: String(r.by || 'Admin Quang Đức'),
            rank: meta.rank,
            status: meta.status,
            remarkTag: tag,
            sessionLabel: r.sessionLabel ? String(r.sessionLabel) : undefined,
            urgent: meta.urgent,
            content,
          });
        }
      }
    };
    ingestMap(stuMap);
    ingestMap(archMap);

    return {
      ...prevStore,
      careLogs: [...addedLogs, ...prevStore.careLogs],
    };
  }

  // Case B: Native `ocean-edu-data.json` or `ocean-edu-classes.json` (classes have nested `students[]`)
  const rawClasses = raw.classes;
  if (
    !Array.isArray(rawClasses) ||
    rawClasses.length === 0 ||
    !Array.isArray((rawClasses[0] as Record<string, unknown>)?.students)
  ) {
    return null;
  }

  const roomCounters: Record<TrackType, number> = { KINDY: 100, KIDS: 200, TEENS: 300, IELTS: 400 };
  const classes: ClassRecord[] = [];
  const classNameById: Record<string, string> = {};

  for (const c of rawClasses as Array<Record<string, unknown>>) {
    const track = getTrackFromGrade(String(c.gradeId || ''));
    roomCounters[track] += 1;
    const levelHistoryArr = Array.isArray(c.levelHistory)
      ? (c.levelHistory as Array<Record<string, unknown>>).map((l) => String(l.name || '')).filter(Boolean)
      : [];
    const name =
      String(c.customName || '') ||
      levelHistoryArr[levelHistoryArr.length - 1] ||
      `XH_${track}_${String(c.number || '')}`;
    const id = String(c.id || `cls-${Math.random().toString(36).slice(2, 8)}`);
    classNameById[id] = name;
    const sched = formatSchedule(
      (c.schedule as Array<{ dow: number; start?: string; end?: string }>) || []
    );
    const startIso = String(c.cycleStart || c.createdAt || '2026-10-01').slice(0, 10);
    const rawCode = String(c.classCode || '').trim();
    const code = rawCode && rawCode !== '-' ? rawCode : `XH-${id.slice(0, 6).toUpperCase()}`;
    const stuArr = Array.isArray(c.students) ? c.students : [];
    const sessionChanges = Array.isArray(c.sessionChanges)
      ? (c.sessionChanges as Array<Record<string, unknown>>).map((sc) => ({
          date: String(sc.from || '').split('|')[0] || '',
          action: String(sc.action || 'defer'),
          reason: String(sc.reason || ''),
        }))
      : [];

    classes.push({
      id,
      code,
      name,
      track,
      gradeId: String(c.gradeId || ''),
      teacher: String(c.fet || 'Chưa phân công'),
      ta: String(c.ta || c.cm || 'Mai Quang Đức'),
      cm: String(c.cm || ''),
      scheduleLabel: sched.label,
      weekdays: sched.weekdays,
      timeRange: sched.timeRange,
      room: `P.${roomCounters[track]}`,
      textbook: getTextbookFromGrade(String(c.gradeId || '')),
      currentUnit: String(c.gradeId || '').toUpperCase().replace(/-/g, ' '),
      status: c.completed ? 'Tạm ngưng' : 'Đang học',
      startDate: startIso,
      expectedCount: stuArr.length,
      levelHistory: levelHistoryArr,
      sessionChanges,
    });
  }

  const students: StudentRecord[] = [];
  const attendance: Record<string, Record<string, AttendanceRecord>> = {};
  const sessionDateSets: Record<string, Set<string>> = {};
  const careLogs: Array<CareLogEntry & { _sortAt: string }> = [];
  const seenRemarkIds = new Set<string>();
  const photoArchiveMap: Record<string, string> = { ...prevStore.photoArchive.map };
  const existingPhotoByCode = new Map(
    prevStore.students.filter((s) => s.photoUrl).map((s) => [s.code, s.photoUrl!])
  );

  const addAtt = (
    classId: string,
    dateIso: string,
    studentId: string,
    status: AttendanceRecord['status'],
    note?: string
  ) => {
    if (!classId || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return;
    if (!sessionDateSets[classId]) sessionDateSets[classId] = new Set();
    sessionDateSets[classId].add(dateIso);
    const key = `${classId}__${dateIso}`;
    if (!attendance[key]) attendance[key] = {};
    if (!attendance[key][studentId]) {
      attendance[key][studentId] = note ? { status, note } : { status };
    }
  };

  const ingestRemarks = (
    stuId: string,
    classId: string,
    list: Array<Record<string, unknown>>
  ) => {
    for (const r of list || []) {
      const rid = String(r.id || `${stuId}-${r.at || Math.random()}`);
      if (seenRemarkIds.has(rid)) continue;
      seenRemarkIds.add(rid);
      const tag = mapRemarkTag(String(r.tag || ''));
      const meta = mapTagToCareMeta(tag);
      const dateIso = String(r.sessionKey || '').split('|')[0] || String(r.at || '').slice(0, 10);
      const content = stripHtmlToPlainText(r.text);
      if (!content) continue;
      careLogs.push({
        id: rid,
        studentId: stuId,
        classId,
        date: fmtDateVi(dateIso) || '27/12/2026',
        _sortAt: String(r.at || (dateIso ? `${dateIso}T12:00:00.000Z` : '2026-10-01T00:00:00.000Z')),
        author: String(r.by || 'Admin Quang Đức'),
        rank: meta.rank,
        status: meta.status,
        remarkTag: tag,
        sessionLabel: r.sessionLabel ? String(r.sessionLabel) : undefined,
        urgent: meta.urgent,
        content,
      });
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
        addAtt(classId, dateIso, stuId, tag === 'absent' ? 'A' : 'P', tag === 'test' ? 'Kiểm tra' : undefined);
      }
    }
  };

  for (const c of rawClasses as Array<Record<string, unknown>>) {
    const classId = String(c.id || '');
    for (const s of (c.students as Array<Record<string, unknown>>) || []) {
      const sid = String(s.id || `stu-${Math.random().toString(36).slice(2, 8)}`);
      const code = String(s.code || sid).trim();
      const en =
        s.englishName && s.englishName !== '-' && s.englishName !== '?'
          ? String(s.englishName).trim()
          : '';
      const phone =
        s.phone && s.phone !== '-' && s.phone !== '?' ? String(s.phone).trim() : '';
      const ec = s.ec && s.ec !== '-' && s.ec !== '?' ? String(s.ec).trim() : '';
      const joinedAt = fmtDateVi(s.joinedAt) || '17/10/2026';
      const stoppedAt = s.stoppedAt ? fmtDateVi(s.stoppedAt) : undefined;
      const status: StudentRecord['status'] =
        s.status === 'stopped' ? 'Đã dừng' : s.enroll === 'trial' ? 'Học thử' : 'Đang học';

      let statusNote: string | undefined;
      if (status === 'Đã dừng') {
        statusNote = `Đã dừng${stoppedAt ? ` (${stoppedAt})` : ''}${s.expireReason ? ` · ${String(s.expireReason)}` : ''}`;
      } else if (Number(s.scholarshipLessons) > 0) {
        statusNote = `Học bổng (${String(s.scholarshipLessons)} buổi)`;
      } else if (s.transferNote) {
        statusNote = String(s.transferNote);
      }

      const rawPecUser = String(s.pecUser || '').trim();
      const rawPecPass = String(s.pecPass || '').trim();
      const pec = rawPecUser
        ? {
            username: rawPecUser,
            password: rawPecPass || 'OE123456',
            status: 'Đã kích hoạt' as const,
            issuedAt: joinedAt,
          }
        : s.pecMode === 'self'
          ? {
              username: 'Tự tạo (PH/HV)',
              password: '—',
              status: 'Đã kích hoạt' as const,
              issuedAt: joinedAt,
            }
          : null;

      const transferHistory = Array.isArray(s.transfers)
        ? (s.transfers as Array<Record<string, unknown>>).map((t) => ({
            date: fmtDateVi(t.at) || joinedAt,
            fromClass: String(t.fromName || classNameById[String(t.fromId || '')] || ''),
            toClass: String(t.toName || classNameById[String(t.toId || '')] || ''),
          }))
        : [];

      if (s.homework && typeof s.homework === 'object') {
        for (const [hwKey, hwVal] of Object.entries(s.homework as Record<string, string>)) {
          const dateIso = hwKey.split('|')[0];
          if (hwVal === 'absent') addAtt(classId, dateIso, sid, 'A', 'Vắng buổi học');
          else if (hwVal === 'miss') addAtt(classId, dateIso, sid, 'L', 'Thiếu BTVN');
          else if (hwVal === 'test') addAtt(classId, dateIso, sid, 'P', 'Buổi kiểm tra');
          else if (hwVal === 'none') addAtt(classId, dateIso, sid, 'P', 'Chưa làm BTVN');
          else if (hwVal === 'applied') addAtt(classId, dateIso, sid, 'P', 'Đã nộp/áp dụng');
          else if (hwVal === 'done') addAtt(classId, dateIso, sid, 'P', 'Hoàn thành BTVN');
        }
      }

      ingestRemarks(sid, classId, (s.remarks as Array<Record<string, unknown>>) || []);
      photoArchiveMap[code] = `img/${code}.jpg`;

      students.push({
        id: sid,
        code,
        fullName: String(s.name || '').trim(),
        englishName: en,
        gender: s.gender === 'Nữ' ? 'Nữ' : 'Nam',
        dob: fmtDateVi(s.dob),
        classId,
        ec,
        parentName: String(s.parentName || '').trim(),
        parentPhone: phone,
        phone2: s.phone2 ? String(s.phone2).trim() : undefined,
        status,
        statusNote,
        stoppedAt,
        enrolledAt: joinedAt,
        previousClass: transferHistory[0]?.fromClass || undefined,
        photoUrl: existingPhotoByCode.get(code),
        archivePath: `img/${code}.jpg`,
        textbookStatus: mapBookStatus(String(s.bookStatus || '')),
        textbookTerm: `Kỳ ${String(c.cycleStart || '2026-10').slice(5, 7)}/${String(c.cycleStart || '2026-10').slice(0, 4)}`,
        pec,
        transferHistory,
        basePresent: 0,
        baseTotal: 0,
        scholarshipLessons: Number(s.scholarshipLessons) || undefined,
      });
    }
  }

  for (const a of (raw.archive as Array<Record<string, unknown>>) || []) {
    const aid = String(a.id || `arc-${Math.random().toString(36).slice(2, 8)}`);
    const code = String(a.code || aid).trim();
    const classId = String(a.lastClassId || '');
    ingestRemarks(aid, classId, (a.remarks as Array<Record<string, unknown>>) || []);
    students.push({
      id: aid,
      code,
      fullName: String(a.name || '').trim(),
      englishName:
        a.englishName && a.englishName !== '-' && a.englishName !== '?'
          ? String(a.englishName).trim()
          : '',
      gender: a.gender === 'Nữ' ? 'Nữ' : 'Nam',
      dob: fmtDateVi(a.dob),
      classId,
      ec: a.ec && a.ec !== '-' && a.ec !== '?' ? String(a.ec).trim() : '',
      parentName: String(a.parentName || '').trim(),
      parentPhone: a.phone && a.phone !== '-' && a.phone !== '?' ? String(a.phone).trim() : '',
      status: 'Lưu trữ',
      statusNote: `${String(a.reason || 'Đã lưu trữ')}${a.archivedAt ? ` (${fmtDateVi(a.archivedAt)})` : ''}`,
      archivedAt: fmtDateVi(a.archivedAt),
      archivedReason: String(a.reason || 'Đã lưu trữ'),
      lastClassName: String(a.lastClassName || classNameById[classId] || ''),
      enrolledAt: fmtDateVi(a.joinedAt),
      archivePath: `img/${code}.jpg`,
      textbookStatus: 'Chưa phát',
      textbookTerm: 'Đã lưu trữ',
      pec: null,
      transferHistory: [],
      basePresent: 0,
      baseTotal: 0,
    });
  }

  careLogs.sort((a, b) => b._sortAt.localeCompare(a._sortAt));
  const cleanCareLogs: CareLogEntry[] = careLogs.map(({ _sortAt, ...rest }) => rest);

  const sessionDates: Record<string, string[]> = {};
  for (const c of classes) {
    const arr = [...(sessionDateSets[c.id] || [])].sort();
    sessionDates[c.id] = arr.length > 0 ? arr : [prevStore.settings.todayIso];
  }

  const holidayMap = new Map<string, HolidayRecord>(
    prevStore.holidays.map((h) => [h.date, h])
  );
  for (const c of classes) {
    for (const sc of c.sessionChanges || []) {
      if (sc.action === 'defer' && /^\d{4}-\d{2}-\d{2}$/.test(sc.date) && !holidayMap.has(sc.date)) {
        holidayMap.set(sc.date, {
          id: `hol-${sc.date}`,
          date: sc.date,
          name: sc.reason || `Nghỉ lễ ${fmtDateVi(sc.date)}`,
          recurring: sc.date.endsWith('09-02'),
          scope: 'Dời buổi tự động',
          skipDenominator: true,
          status: sc.date >= prevStore.settings.todayIso ? 'Đã áp dụng' : 'Đã qua',
        });
      }
    }
  }

  const rawAccounts = Array.isArray(raw.accounts)
    ? (raw.accounts as Array<Record<string, unknown>>).map((a, idx) => ({
        username: String(a.username || ''),
        password: String(a.password || ''),
        displayName: String(a.name || a.username || ''),
        initials: initialsFromName(String(a.name || a.username || '')),
        role: mapRole(String(a.role || '')),
        appearance: {
          skin: idx === 0 ? 'default' : String((a.appearance as Record<string, unknown>)?.skin || 'default'),
          iface: idx === 0 ? 'classic' : String((a.appearance as Record<string, unknown>)?.iface || 'classic'),
        },
      }))
    : prevStore.accounts;

  const rawSettings = (raw.settings || {}) as Record<string, unknown>;
  const personnel: PersonnelRecord[] | undefined = Array.isArray(raw.personnel)
    ? (raw.personnel as Array<Record<string, unknown>>).map((p) => ({
        id: String(p.id || ''),
        name: String(p.name || ''),
        code: String(p.code || ''),
        position: String(p.position || ''),
        dob: fmtDateVi(p.dob),
        gender: String(p.gender || ''),
      }))
    : prevStore.personnel;

  const announcements: AnnouncementItem[] | undefined = Array.isArray(raw.announcements)
    ? (raw.announcements as Array<Record<string, unknown>>)
        .slice(0, 40)
        .map((a) => ({
          id: String(a.id || ''),
          date: fmtDateVi(a.at),
          text: stripHtmlToPlainText(a.text),
          kind: String(a.kind || 'system'),
        }))
    : prevStore.announcements;

  return {
    ...prevStore,
    rev: Number(rawSettings.rev) || prevStore.rev + 1,
    settings: {
      ...prevStore.settings,
      title: String(rawSettings.title || prevStore.settings.title),
    },
    accounts: rawAccounts.length > 0 ? rawAccounts : prevStore.accounts,
    classes,
    students,
    attendance,
    sessionDates,
    careLogs: cleanCareLogs.length > 0 ? cleanCareLogs : prevStore.careLogs,
    holidays: [...holidayMap.values()].sort((a, b) => b.date.localeCompare(a.date)),
    bookGap: (rawSettings.bookGap as Record<string, number>) || prevStore.bookGap,
    personnel,
    announcements,
    examsCount: Array.isArray(raw.exams) ? raw.exams.length : prevStore.examsCount,
    photoArchive: {
      ...prevStore.photoArchive,
      updatedAt: new Date().toISOString(),
      map: photoArchiveMap,
    },
  };
}
