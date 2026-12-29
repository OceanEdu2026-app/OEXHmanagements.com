export type AppPage =
  | 'dashboard'
  | 'classes'
  | 'students'
  | 'attendance'
  | 'schedule'
  | 'data';

export type TrackType = 'KINDY' | 'KIDS' | 'TEENS' | 'IELTS';

export type StudentStatus = 'Đang học' | 'Đã dừng' | 'Học thử' | 'Lưu trữ';

export type AttendanceCode = 'P' | 'L' | 'E' | 'A' | 'M';

export type TextbookStatus =
  | 'Đã phát & thu phí'
  | 'Đã phát (chưa thu)'
  | 'Đã đóng (chưa phát)'
  | 'Đã có sách'
  | 'Chưa phát'
  | 'Đã phát';

export type RemarkTag =
  | 'finished'
  | 'redo'
  | 'issue'
  | 'incomplete'
  | 'absent'
  | 'test'
  | 'uncategorized';

export type CareRank = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

export type CareStatus = 'Chưa xử lý' | 'Đang theo dõi' | 'Hoàn tất';

export type SkinGroup =
  | 'Aesthetic 2000s'
  | 'Diversity 2010s'
  | 'Post-modernized 2020s';

export interface SkinDefinition {
  id: string;
  name: string;
  iface: string;
  group: SkinGroup;
  isDark?: boolean;
  swatch: string;
  description: string;
}

export interface AdminAppearance {
  skin: string;
  iface: string;
}

export interface AdminAccount {
  username: string;
  password: string;
  displayName: string;
  initials: string;
  role: 'Admin' | 'Commenter' | 'BSA' | 'Guest';
  appearance: AdminAppearance;
}

export interface SessionUser {
  username: string;
  displayName: string;
  initials: string;
  loginAt: string;
  remember: boolean;
  autoLock30m: boolean;
}

export interface ClassRecord {
  id: string;
  code: string;
  name: string;
  track: TrackType;
  gradeId?: string;
  teacher: string;
  ta: string;
  cm?: string;
  scheduleLabel: string;
  weekdays: number[]; // 0=CN, 1=T2, 2=T3, 3=T4, 4=T5, 5=T6, 6=T7
  timeRange: string;
  room: string;
  textbook: string;
  currentUnit: string;
  status: 'Đang học' | 'Sắp khai giảng' | 'Tạm ngưng';
  startDate: string;
  expectedCount?: number;
  levelHistory?: string[];
  sessionChanges?: { date: string; action: string; reason: string }[];
}

export interface StudentTransferHistory {
  date: string;
  fromClass: string;
  toClass: string;
  note?: string;
}

export interface PecAccount {
  username: string;
  password: string;
  status: 'Đã kích hoạt' | 'Chưa kích hoạt' | 'Đã khóa';
  issuedAt: string;
}

export interface StudentRecord {
  id: string;
  code: string;
  fullName: string;
  englishName: string;
  gender: 'Nam' | 'Nữ';
  dob: string;
  classId: string;
  ec: string;
  parentName: string;
  parentPhone: string;
  phone2?: string;
  status: StudentStatus;
  statusNote?: string;
  stoppedAt?: string;
  archivedAt?: string;
  archivedReason?: string;
  lastClassName?: string;
  enrolledAt: string;
  previousClass?: string;
  photoUrl?: string;
  archivePath?: string;
  textbookStatus: TextbookStatus;
  textbookTerm: string;
  pec: PecAccount | null;
  transferHistory: StudentTransferHistory[];
  basePresent: number;
  baseTotal: number;
  duplicateFlag?: boolean;
  scholarshipLessons?: number;
}

export interface AttendanceRecord {
  status: AttendanceCode;
  note?: string;
}

export interface CareLogEntry {
  id: string;
  studentId: string;
  classId: string;
  date: string;
  author: string;
  rank: CareRank;
  status: CareStatus;
  remarkTag?: RemarkTag;
  sessionLabel?: string;
  urgent?: boolean;
  content: string;
  evidenceUrl?: string;
}

export interface HolidayRecord {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  recurring: boolean;
  scope: string;
  skipDenominator: boolean;
  status: 'Đã áp dụng' | 'Đã qua';
}

export interface CurriculumItem {
  id: string;
  track: TrackType;
  title: string;
  unitsTotal: number;
  currentUnit: string;
  publisher: string;
  feeVnd: number;
}

export interface PersonnelRecord {
  id: string;
  name: string;
  code: string;
  position: string;
  dob?: string;
  gender?: string;
}

export interface AnnouncementItem {
  id: string;
  date: string;
  text: string;
  kind: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
}

export interface RollbackSnapshot {
  id: string;
  rev: number;
  createdAt: string;
  label: string;
  payload: string;
}

export interface PhotoArchiveState {
  folder: string;
  updatedAt: string;
  totalBytes: number;
  map: Record<string, string>;
}

export interface AppSettings {
  title: string;
  autoSync: boolean;
  version: string;
  storageKey: string;
  todayIso: string;
}

export interface OceanStore {
  dataVersion?: string;
  rev: number;
  storageKey: 'oceanEdu.v1';
  appVersion: string;
  settings: AppSettings;
  accounts: AdminAccount[];
  classes: ClassRecord[];
  students: StudentRecord[];
  // Key format: `${classId}__${dateIso}` -> { [studentId]: AttendanceRecord }
  attendance: Record<string, Record<string, AttendanceRecord>>;
  sessionDates: Record<string, string[]>; // classId -> YYYY-MM-DD[]
  careLogs: CareLogEntry[];
  holidays: HolidayRecord[];
  curriculums: CurriculumItem[];
  bookGap?: Record<string, number>;
  personnel?: PersonnelRecord[];
  announcements?: AnnouncementItem[];
  examsCount?: number;
  photoArchive: PhotoArchiveState;
  auditLogs: AuditLogEntry[];
  snapshots: RollbackSnapshot[];
}

export interface PreviewPayload {
  src: string;
  caption: string;
}

export interface GateConfirmPayload {
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}
