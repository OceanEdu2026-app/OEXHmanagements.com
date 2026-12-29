import {
  AdminAccount,
  AnnouncementItem,
  AttendanceRecord,
  CareLogEntry,
  ClassRecord,
  HolidayRecord,
  OceanStore,
  PersonnelRecord,
  StudentRecord,
} from '../types/ocean';
import realDataset from './realDataset.json';

// Exact hotlinked visual assets from the Stitch design exports
export const OCEAN_LOGO_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrDiskp83rEfYq3q8gXBG4VeZBmU6QOmlC0nhDI34r1IC4PUlF6eDmrtVbHnhxvVKJwzWYY8-QRfHelZS1TJh2Clbk1aeAcRjZa9sxYVrR5sMHkdifKF_pScTomaqU5EFKllqjlKogJF_QIWZ0vWKG0RhIvKEvCJn_FBOl39m769K2oeve9XcRPXQsVdz1SWn4KD16LMqoro5nSBWzrrPNVZMQptfCJYsN51SoIE7yHAvOQsvkL17bvV76Fv';

export const STUDENT_PHOTO_KIEU_ANH_TRUONG =
  'https://lh3.googleusercontent.com/aida/ALJJyrBqRyyX6nCVN9gznr3771UzgVBLcN5ZWZvl_pGi6UdeNpJssjnDU6y9oomuE2qg0ks9ig4aEsMi6NEl6N6aSjMpqpPDizu55jGK4nFvHCcoLz3vlVjTjPXYGGNscHxiSpKqg-9DNvO_0PldBdby-7va-kJ2tHJDuTsYNYvzqz9kkTBVh2dMGrYMqgIEmv7YmhoFKK3MZuPa2HetT-75asKvpsQjZB4PFsiztJENCAKV-aa59x_DjMNQSiuwPTE';

export const STUDENT_PHOTO_DINH_THAO_VY =
  'https://lh3.googleusercontent.com/aida/ALJJyrAdqvQNmwM_GhjD8-eB7-7sHpYf7gOuekr_fgws8R5VKFXzH8d2qqfEEsuhdG_fs3-W3PRc1kLEumzrER3WIYEmw2PKLZXghJ6biw8T4rK05GSSrmiaJ_WZ_mvWezN771VEHzXu890aCIg0jAaRO5LwQw97uiliu7FM3vQhVVK6MM7gVqClIcpHs9m55BqDEz1FaimXaUBnHk6wVQnM_ZLb1wZFuOHGttxzKC_ZMDcgvuUnhnLKAInFFmSIFOU';

export const STUDENT_PHOTO_NGUYEN_GIA_HAN =
  'https://lh3.googleusercontent.com/aida/ALJJyrDXLr76zPNSI5cdlscve5i3FjuRc05k8WkiVYjbubm_8B_icUUwa0jtzZX2B1_l61b2EV9ZKrlr16z2wVNd86oFTa_rpVOHkaANiKUXNONvQnt4iORJia6CZQDO8aMQN7qLyLpZGqqh_hodD-ZtxdUiOXdLmAV0nCp97Dvfgi3eGVabub8KutEObvOPo24tbafkwZVtkAh-xFR8-s9S7b6JoCT8qah8B66xHbvIGBd-lvcki-xt5602RR1wrSg';

export const STORAGE_KEY = 'oceanEdu.v1';
export const SESSION_KEY = 'oceanEduUser';
export const DATA_VERSION = 'real-2026-12-27-v2';
export const DEFAULT_CLASS_ID = 'enib22mv5c8rw2'; // XH_TEENS7_1A
export const DEFAULT_STUDENT_ID = '4v0586mvc37sls'; // Kiều Anh Trường (24_0015871)

const PHOTO_OVERRIDES: Record<string, string> = {
  '24_0015871': STUDENT_PHOTO_KIEU_ANH_TRUONG,
  '26_0020326': STUDENT_PHOTO_DINH_THAO_VY,
  '26_0131186': STUDENT_PHOTO_NGUYEN_GIA_HAN,
};

export function createSeedStore(): OceanStore {
  const ds = realDataset as unknown as {
    rev: number;
    title: string;
    savedAt: string;
    accounts: AdminAccount[];
    classes: ClassRecord[];
    students: StudentRecord[];
    attendance: Record<string, Record<string, AttendanceRecord>>;
    sessionDates: Record<string, string[]>;
    careLogs: CareLogEntry[];
    holidays: HolidayRecord[];
    bookGap: Record<string, number>;
    personnel: PersonnelRecord[];
    announcements: AnnouncementItem[];
    examsCount: number;
    photoArchiveMap: Record<string, string>;
  };

  const students: StudentRecord[] = ds.students.map((s) => {
    const overridePhoto = PHOTO_OVERRIDES[s.code];
    return overridePhoto ? { ...s, photoUrl: overridePhoto } : { ...s };
  });

  const activeCount = students.filter((s) => s.status !== 'Lưu trữ').length;

  return {
    dataVersion: DATA_VERSION,
    rev: ds.rev || 1400,
    storageKey: 'oceanEdu.v1',
    appVersion: '1.7.3',
    settings: {
      title: ds.title || 'Ocean EDU - Student management list (Unofficial) ver 1.7.3',
      autoSync: true,
      version: '1.7.3',
      storageKey: 'oceanEdu.v1',
      todayIso: '2026-12-29',
    },
    accounts: ds.accounts.map((a) => ({
      ...a,
      appearance: { ...a.appearance },
    })),
    classes: ds.classes.map((c) => ({ ...c })),
    students,
    sessionDates: { ...ds.sessionDates },
    attendance: { ...ds.attendance },
    careLogs: ds.careLogs.map((l) => ({ ...l })),
    holidays: ds.holidays.map((h) => ({ ...h })),
    curriculums: [
      {
        id: 'cur-kindy-1',
        track: 'KINDY',
        title: 'My Disney Stars 1–3',
        unitsTotal: 8,
        currentUnit: 'Pre-Kindy → Kindy 3B',
        publisher: 'Pearson',
        feeVnd: 450000,
      },
      {
        id: 'cur-kids-1',
        track: 'KIDS',
        title: 'English Code Starter – 5B',
        unitsTotal: 8,
        currentUnit: 'Pre-Kids → Kids 5B',
        publisher: 'Pearson',
        feeVnd: 520000,
      },
      {
        id: 'cur-teens-1',
        track: 'TEENS',
        title: 'FOCUS 1–2 (Coursebook & Workbook)',
        unitsTotal: 8,
        currentUnit: 'Teens 1A → Teens 2B',
        publisher: 'Pearson',
        feeVnd: 650000,
      },
      {
        id: 'cur-ielts-1',
        track: 'IELTS',
        title: 'Mindset for IELTS 1 (4.0)',
        unitsTotal: 8,
        currentUnit: 'IELTS 4.0',
        publisher: 'Cambridge',
        feeVnd: 780000,
      },
    ],
    bookGap: { ...(ds.bookGap || {}) },
    personnel: (ds.personnel || []).map((p) => ({ ...p })),
    announcements: (ds.announcements || []).map((a) => ({ ...a })),
    examsCount: ds.examsCount || 2,
    photoArchive: {
      folder: 'img/',
      updatedAt: ds.savedAt || '2026-12-27T08:54:50.850Z',
      totalBytes: activeCount * 38000,
      map: { ...(ds.photoArchiveMap || {}) },
    },
    auditLogs: [
      {
        id: 'aud-1',
        timestamp: '27/12 15:54',
        actor: 'Hệ thống',
        action: `Đồng bộ toàn bộ dữ liệu thực: ${ds.classes.length} lớp · ${activeCount} HV · ${ds.careLogs.length} nhận xét (rev #${ds.rev})`,
      },
      {
        id: 'aud-2',
        timestamp: '27/12 08:50',
        actor: 'Admin Quang Đức',
        action: 'Cập nhật trạng thái dừng HV 25_0025791 (Nguyễn Thành Đức)',
      },
      {
        id: 'aud-3',
        timestamp: '25/12 06:00',
        actor: 'Hệ thống',
        action: 'Lập lịch tự động kiểm tra giữa kỳ & kho giáo trình',
      },
    ],
    snapshots: [],
  };
}
