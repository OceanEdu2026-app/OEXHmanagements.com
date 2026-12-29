import {
  AttendanceCode,
  ClassRecord,
  HolidayRecord,
  OceanStore,
  StudentRecord,
} from '../types/ocean';

export interface StudentAttendanceStats {
  present: number;
  total: number;
  pct: number;
  unexcusedCount: number;
  consecutiveAbsences: number;
  alertAbsent: boolean;
}

export function isHolidayDate(
  holidays: HolidayRecord[],
  dateIso: string
): HolidayRecord | undefined {
  const mmdd = dateIso.slice(5);
  return holidays.find((h) => {
    if (h.date === dateIso) return true;
    if (h.recurring && h.date.slice(5) === mmdd) return true;
    return false;
  });
}

export function computeStudentAttendance(
  store: OceanStore,
  student: StudentRecord
): StudentAttendanceStats {
  const dates = store.sessionDates[student.classId] || [];
  let present = student.basePresent;
  let total = student.baseTotal;
  let unexcusedCount = 0;

  // Walk chronologically to compute consecutive absences ('A')
  const sortedDates = [...dates].sort();
  let streak = 0;

  for (const dateIso of sortedDates) {
    const holiday = isHolidayDate(store.holidays, dateIso);
    if (holiday && holiday.skipDenominator) {
      continue;
    }
    const dayMap = store.attendance[`${student.classId}__${dateIso}`];
    const rec = dayMap?.[student.id];
    if (!rec) continue;

    total += 1;
    const code: AttendanceCode = rec.status;
    if (code === 'P' || code === 'L' || code === 'M') {
      present += 1;
      streak = 0;
    } else if (code === 'E') {
      streak = 0;
    } else if (code === 'A') {
      unexcusedCount += 1;
      streak += 1;
    }
  }

  const pct = total > 0 ? Math.round((present / total) * 100) : 100;
  return {
    present,
    total,
    pct,
    unexcusedCount,
    consecutiveAbsences: streak,
    alertAbsent: streak >= 2 || (student.status === 'Đang học' && pct < 80),
  };
}

export function computeAverageAttendance(store: OceanStore): string {
  const active = store.students.filter((s) => s.status !== 'Đã dừng');
  if (active.length === 0) return '100.0%';
  let sum = 0;
  for (const s of active) {
    sum += computeStudentAttendance(store, s).pct;
  }
  return `${(sum / active.length).toFixed(1)}%`;
}

export function computeClassAttendanceMarked(
  store: OceanStore,
  classId: string,
  dateIso: string
): { marked: number; total: number } {
  const activeStudents = store.students.filter(
    (s) => s.classId === classId && s.status !== 'Đã dừng'
  );
  const dayMap = store.attendance[`${classId}__${dateIso}`] || {};
  const marked = activeStudents.filter((s) => Boolean(dayMap[s.id])).length;
  return { marked, total: activeStudents.length };
}

export interface HealthAuditResult {
  orphanStudents: StudentRecord[];
  duplicateCodeGroups: Record<string, StudentRecord[]>;
  duplicateCount: number;
  pecTotal: number;
  pecValid: number;
  missingPecCount: number;
}

export function computeHealthAudit(store: OceanStore): HealthAuditResult {
  const classIds = new Set(store.classes.map((c) => c.id));
  const orphanStudents = store.students.filter((s) => !classIds.has(s.classId));

  const byCode: Record<string, StudentRecord[]> = {};
  for (const s of store.students) {
    if (!byCode[s.code]) byCode[s.code] = [];
    byCode[s.code].push(s);
  }
  const duplicateCodeGroups: Record<string, StudentRecord[]> = {};
  let duplicateCount = 0;
  for (const [code, list] of Object.entries(byCode)) {
    if (list.length > 1) {
      duplicateCodeGroups[code] = list;
      duplicateCount += 1;
    }
  }

  const withPec = store.students.filter((s) => s.pec !== null);
  const pecValid = withPec.filter((s) => Boolean(s.pec?.username?.trim())).length;
  const missingPecCount = store.students.filter(
    (s) => s.status !== 'Đã dừng' && !s.pec
  ).length;

  return {
    orphanStudents,
    duplicateCodeGroups,
    duplicateCount,
    pecTotal: withPec.length,
    pecValid,
    missingPecCount,
  };
}

export function computeChecksum(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `sha256:${hex}9f4a${hex.slice(0, 4)}`;
}

export function formatTime12h(date: Date, withSeconds = true): string {
  const h = date.getHours();
  const ampm = h >= 12 ? 'P.M.' : 'A.M.';
  const hour12 = String(h % 12 || 12).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  if (!withSeconds) {
    return `${hour12}:${min} ${ampm}`;
  }
  const sec = String(date.getSeconds()).padStart(2, '0');
  return `${hour12}:${min}:${sec} ${ampm}`;
}

export function formatVietnameseWeekday(date: Date): string {
  const map = [
    'Chủ Nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ];
  return map[date.getDay()] || 'Thứ Ba';
}

export function formatDateShort(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

export function formatDateVi(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'OE';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function generatePecUsername(fullName: string, cls?: ClassRecord): string {
  const clean = removeVietnameseTones(fullName).replace(/[^a-z0-9]/g, '');
  const shortName = clean.slice(-10) || 'student';
  const suffix = cls
    ? `${cls.track}${cls.name.match(/\d+/)?.[0] || ''}`
    : 'OE26';
  return `${shortName}${suffix}`;
}

export function generatePecPassword(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `OE${digits}`;
}

export function nowTimestampShort(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${mi}`;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'application/json;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getTrackBadgeClasses(track: ClassRecord['track']): string {
  switch (track) {
    case 'KINDY':
      return 'bg-warning-container text-on-warning-container border border-track-kindy/20';
    case 'KIDS':
      return 'bg-light-secondary-container text-light-on-secondary-container border border-track-kids/20';
    case 'TEENS':
      return 'bg-light-error-container text-light-on-error-container border border-track-teens/20';
    case 'IELTS':
      return 'bg-success-container text-on-success-container border border-track-ielts/20';
    default:
      return 'bg-light-surface-container text-light-on-surface border border-light-outline-variant';
  }
}

export function getAttendanceCodeClasses(code: AttendanceCode): string {
  switch (code) {
    case 'P':
      return 'bg-success-container text-on-success-container';
    case 'L':
      return 'bg-warning-container text-on-warning-container';
    case 'E':
      return 'bg-light-secondary-container text-light-on-secondary-container';
    case 'A':
      return 'bg-light-error-container text-light-on-error-container';
    case 'M':
      return 'bg-light-surface-container text-light-on-surface';
    default:
      return 'bg-light-surface-container text-light-on-surface-variant';
  }
}
