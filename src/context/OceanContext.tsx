import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createSeedStore,
  DATA_VERSION,
  DEFAULT_CLASS_ID,
  DEFAULT_STUDENT_ID,
  SESSION_KEY,
  STORAGE_KEY,
} from '../data/seed';
import { SKIN_MAP } from '../data/skins';
import {
  AdminAccount,
  AppPage,
  AttendanceCode,
  CareLogEntry,
  CareRank,
  CareStatus,
  ClassRecord,
  GateConfirmPayload,
  HolidayRecord,
  OceanStore,
  PreviewPayload,
  RemarkTag,
  SessionUser,
  StudentRecord,
} from '../types/ocean';
import {
  GithubSyncConfig,
  GithubSyncState,
  hydrateRemoteJson,
  isGithubPushConfigured,
  loadGithubSyncConfig,
  normalizeRepoPath,
  pullFromGitHubSource,
  pushToGitHubSource,
  safeLocalGet,
  safeLocalRemove,
  safeLocalSet,
  safeSessionGet,
  safeSessionRemove,
  safeSessionSet,
  saveGithubSyncConfig,
  serializeStoreForGitHub,
} from '../utils/githubStorage';
import { tryParseNativeOceanExport } from '../utils/importNativeOcean';
import {
  downloadTextFile,
  generatePecPassword,
  generatePecUsername,
  nowTimestampShort,
} from '../utils/oceanMath';

function loadStoreFromStorage(): OceanStore {
  try {
    const raw = safeLocalGet(STORAGE_KEY);
    if (!raw) return createSeedStore();
    const parsed = JSON.parse(raw) as Partial<OceanStore>;
    if (
      !parsed ||
      !Array.isArray(parsed.classes) ||
      !Array.isArray(parsed.students) ||
      parsed.dataVersion !== DATA_VERSION
    ) {
      const fresh = createSeedStore();
      safeLocalSet(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const fallback = createSeedStore();
    return {
      ...fallback,
      ...parsed,
      settings: { ...fallback.settings, ...(parsed.settings || {}) },
      photoArchive: { ...fallback.photoArchive, ...(parsed.photoArchive || {}) },
      accounts: parsed.accounts && parsed.accounts.length > 0 ? parsed.accounts : fallback.accounts,
      curriculums:
        parsed.curriculums && parsed.curriculums.length > 0
          ? parsed.curriculums
          : fallback.curriculums,
      auditLogs: parsed.auditLogs || fallback.auditLogs,
      snapshots: parsed.snapshots || [],
    };
  } catch {
    return createSeedStore();
  }
}

function loadSessionFromStorage(): SessionUser | null {
  try {
    const sessionRaw = safeSessionGet(SESSION_KEY);
    if (sessionRaw) return JSON.parse(sessionRaw) as SessionUser;
    const localRaw = safeLocalGet(SESSION_KEY);
    if (localRaw) {
      const parsed = JSON.parse(localRaw) as SessionUser;
      safeSessionSet(SESSION_KEY, localRaw);
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function applySkinToDom(skinId: string) {
  const skin = SKIN_MAP[skinId] || SKIN_MAP.default;
  const html = document.documentElement;
  html.setAttribute('data-skin', skin.id);
  html.setAttribute('data-iface', skin.iface);
  if (skin.isDark) {
    html.classList.add('dark');
    html.setAttribute('data-theme', 'night');
  } else {
    html.classList.remove('dark');
    html.setAttribute('data-theme', 'day');
  }
}

interface OceanContextValue {
  store: OceanStore;
  session: SessionUser | null;
  currentAdmin: AdminAccount | undefined;
  activePage: AppPage;
  activeAnchor: string | null;
  selectedClassId: string;
  selectedStudentId: string;
  syncState: 'synced' | 'saving';
  githubConfig: GithubSyncConfig;
  githubSyncState: GithubSyncState;
  githubSyncMessage: string | null;
  hasUnsavedGithubChanges: boolean;
  githubConfiguredForPush: boolean;
  sidebarCollapsed: boolean;
  settingsOpen: boolean;
  clockOpen: boolean;
  noticeOpen: boolean;
  preview: PreviewPayload | null;
  gateConfirm: GateConfirmPayload | null;
  toastMessage: string | null;
  navigate: (page: AppPage, anchor?: string) => void;
  clearAnchor: () => void;
  setSelectedClassId: (id: string) => void;
  setSelectedStudentId: (id: string) => void;
  openStudent360: (studentId: string) => void;
  setSidebarCollapsed: (v: boolean) => void;
  setSettingsOpen: (v: boolean) => void;
  setClockOpen: (v: boolean) => void;
  setNoticeOpen: (v: boolean) => void;
  openPreview: (payload: PreviewPayload) => void;
  closePreview: () => void;
  openGate: (payload: GateConfirmPayload) => void;
  closeGate: () => void;
  showToast: (msg: string) => void;
  login: (
    username: string,
    password: string,
    remember: boolean,
    autoLock30m: boolean
  ) => { ok: boolean; error?: string };
  logout: () => void;
  setSkin: (skinId: string) => void;
  updateSettingsTitle: (title: string) => void;
  toggleAutoSync: (enabled: boolean) => void;
  changeAdminPassword: (oldPass: string, newPass: string) => { ok: boolean; msg: string };
  addAdminAccount: (username: string, displayName: string, password: string) => { ok: boolean; msg: string };
  addClass: (cls: Omit<ClassRecord, 'id'>) => ClassRecord;
  cloneClass: (classId: string, newName: string) => ClassRecord | null;
  updateClass: (classId: string, patch: Partial<ClassRecord>) => void;
  addStudent: (student: Omit<StudentRecord, 'id' | 'transferHistory'>) => StudentRecord;
  updateStudent: (studentId: string, patch: Partial<StudentRecord>) => void;
  transferStudents: (studentIds: string[], targetClassId: string, note?: string) => void;
  updateStudentPhoto: (studentId: string, dataUrl: string) => void;
  setAttendance: (
    classId: string,
    dateIso: string,
    studentId: string,
    status: AttendanceCode,
    note?: string
  ) => void;
  setAttendanceNote: (classId: string, dateIso: string, studentId: string, note: string) => void;
  markAllPresent: (classId: string, dateIso: string) => void;
  addSessionDate: (classId: string, dateIso: string) => void;
  addCareLog: (entry: {
    studentId: string;
    classId: string;
    rank: CareRank;
    status: CareStatus;
    remarkTag?: RemarkTag;
    urgent?: boolean;
    content: string;
    evidenceUrl?: string;
  }) => void;
  updateCareLogStatus: (logId: string, status: CareStatus) => void;
  addHoliday: (holiday: Omit<HolidayRecord, 'id' | 'status'>) => void;
  deleteHoliday: (holidayId: string) => void;
  toggleHolidaySkip: (holidayId: string) => void;
  provisionPec: (studentId: string, username?: string, password?: string) => void;
  provisionPecBulk: (studentIds: string[]) => number;
  createRollbackSnapshot: (label?: string) => void;
  restoreSnapshot: (snapshotId: string) => void;
  replaceStoreFromJson: (rawJson: string, label?: string) => { ok: boolean; error?: string };
  mergeImportedStudents: (rows: Partial<StudentRecord>[], mode: 'merge' | 'replace') => { added: number; updated: number };
  updatePhotoArchiveMap: (map: Record<string, string>, totalBytes?: number) => void;
  resetToSeed: () => void;
  updateGithubConfig: (patch: Partial<GithubSyncConfig>) => void;
  pullFromGitHub: (opts?: { force?: boolean; silent?: boolean }) => Promise<{ ok: boolean; updated?: boolean; error?: string }>;
  pushToGitHub: (opts?: { message?: string; forceOverwrite?: boolean; silent?: boolean }) => Promise<{ ok: boolean; conflict?: boolean; error?: string }>;
  exportGithubDataFile: () => void;
}

const OceanContext = createContext<OceanContextValue | null>(null);

export const OceanProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<OceanStore>(() => loadStoreFromStorage());
  const [session, setSession] = useState<SessionUser | null>(() => loadSessionFromStorage());
  const [activePage, setActivePage] = useState<AppPage>('dashboard');
  const [activeAnchor, setActiveAnchor] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string>(DEFAULT_CLASS_ID);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(DEFAULT_STUDENT_ID);
  const [syncState, setSyncState] = useState<'synced' | 'saving'>('synced');
  const [githubConfig, setGithubConfig] = useState<GithubSyncConfig>(() => loadGithubSyncConfig());
  const [githubSyncState, setGithubSyncState] = useState<GithubSyncState>('idle');
  const [githubSyncMessage, setGithubSyncMessage] = useState<string | null>(null);
  const [hasUnsavedGithubChanges, setHasUnsavedGithubChanges] = useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [clockOpen, setClockOpen] = useState<boolean>(false);
  const [noticeOpen, setNoticeOpen] = useState<boolean>(false);
  const [preview, setPreview] = useState<PreviewPayload | null>(null);
  const [gateConfirm, setGateConfirm] = useState<GateConfirmPayload | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimer = useRef<number | null>(null);
  const syncTimer = useRef<number | null>(null);
  const autoPushTimer = useRef<number | null>(null);
  const storeRef = useRef<OceanStore>(store);
  const githubConfigRef = useRef<GithubSyncConfig>(githubConfig);
  const hasBootPulledRef = useRef<boolean>(false);

  useEffect(() => {
    storeRef.current = store;
  }, [store]);

  useEffect(() => {
    githubConfigRef.current = githubConfig;
  }, [githubConfig]);

  const githubConfiguredForPush = useMemo(
    () => isGithubPushConfigured(githubConfig),
    [githubConfig]
  );

  const currentAdmin = useMemo(() => {
    if (!session) return store.accounts[0];
    return store.accounts.find((a) => a.username === session.username) || store.accounts[0];
  }, [store.accounts, session]);

  // Apply skin whenever current admin's appearance changes
  useEffect(() => {
    const skinId = currentAdmin?.appearance?.skin || 'default';
    applySkinToDom(skinId);
  }, [currentAdmin?.appearance?.skin]);

  // Auto-lock timer (30 minutes of inactivity when enabled)
  useEffect(() => {
    if (!session || !session.autoLock30m) return;
    let timer = window.setTimeout(() => {
      safeSessionRemove(SESSION_KEY);
      safeLocalRemove(SESSION_KEY);
      setSession(null);
    }, 30 * 60 * 1000);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        safeSessionRemove(SESSION_KEY);
        safeLocalRemove(SESSION_KEY);
        setSession(null);
      }, 30 * 60 * 1000);
    };
    window.addEventListener('pointerdown', reset);
    window.addEventListener('keydown', reset);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
    };
  }, [session]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const updateGithubConfig = useCallback((patch: Partial<GithubSyncConfig>) => {
    setGithubConfig((prev) => {
      const next: GithubSyncConfig = {
        ...prev,
        ...patch,
        owner: (patch.owner ?? prev.owner).trim(),
        repo: (patch.repo ?? prev.repo).trim(),
        branch: (patch.branch ?? prev.branch).trim() || 'main',
        filePath: normalizeRepoPath(patch.filePath ?? prev.filePath),
        token: patch.token !== undefined ? patch.token.trim() : prev.token,
        scriptUrl: patch.scriptUrl !== undefined ? patch.scriptUrl.trim() : prev.scriptUrl,
      };
      saveGithubSyncConfig(next);
      githubConfigRef.current = next;
      return next;
    });
  }, []);

  const pushToGitHub = useCallback(
    async (opts?: { message?: string; forceOverwrite?: boolean; silent?: boolean }) => {
      const cfg = githubConfigRef.current;
      const latestStore = storeRef.current;

      setGithubSyncState('pushing');
      setGithubSyncMessage('Đang đẩy dữ liệu lên GitHub...');

      const res = await pushToGitHubSource(cfg, latestStore, opts);
      if (res.ok) {
        const syncedAt = new Date().toISOString();
        const nextCfg: GithubSyncConfig = {
          ...cfg,
          lastSha: res.sha || cfg.lastSha,
          lastSyncedAt: syncedAt,
          lastCommitUrl: res.commitUrl || cfg.lastCommitUrl,
        };
        saveGithubSyncConfig(nextCfg);
        githubConfigRef.current = nextCfg;
        setGithubConfig(nextCfg);
        setHasUnsavedGithubChanges(false);
        setGithubSyncState('synced');
        setGithubSyncMessage(`Đã lưu rev #${latestStore.rev} lên GitHub lúc ${nowTimestampShort()}`);
        if (!opts?.silent) {
          showToast(`Đã lưu dữ liệu rev #${latestStore.rev} lên GitHub thành công.`);
        }
        return { ok: true };
      }

      if (res.conflict) {
        setGithubSyncState('conflict');
        setGithubSyncMessage(res.error || 'Xung đột dữ liệu với GitHub.');
        if (!opts?.silent) {
          showToast(res.error || 'Dữ liệu trên GitHub đã thay đổi. Hãy tải bản mới trước khi lưu.');
        }
        return { ok: false, conflict: true, error: res.error };
      }

      setGithubSyncState('error');
      setGithubSyncMessage(res.error || 'Lưu lên GitHub thất bại.');
      if (!opts?.silent) {
        showToast(res.error || 'Không thể lưu lên GitHub.');
      }
      return { ok: false, error: res.error };
    },
    [showToast]
  );

  const pullFromGitHub = useCallback(
    async (opts?: { force?: boolean; silent?: boolean }) => {
      const cfg = githubConfigRef.current;
      setGithubSyncState('pulling');
      setGithubSyncMessage('Đang kiểm tra dữ liệu từ GitHub...');

      const res = await pullFromGitHubSource(cfg);
      if (!res.ok || !res.rawJson) {
        setGithubSyncState('error');
        setGithubSyncMessage(res.error || 'Không thể tải dữ liệu từ GitHub.');
        if (!opts?.silent) {
          showToast(res.error || 'Không thể tải dữ liệu từ GitHub.');
        }
        return { ok: false, error: res.error };
      }

      const currentStore = storeRef.current;
      const hydrated = hydrateRemoteJson(res.rawJson, currentStore);
      if (!hydrated.ok) {
        setGithubSyncState('error');
        setGithubSyncMessage(hydrated.error);
        if (!opts?.silent) showToast(hydrated.error);
        return { ok: false, error: hydrated.error };
      }

      const shouldApply = Boolean(opts?.force) || hydrated.remoteRev > currentStore.rev;
      const nextCfg: GithubSyncConfig = {
        ...cfg,
        lastSha: res.sha || cfg.lastSha,
        lastSyncedAt: new Date().toISOString(),
      };
      saveGithubSyncConfig(nextCfg);
      githubConfigRef.current = nextCfg;
      setGithubConfig(nextCfg);

      if (shouldApply) {
        const nextStore = hydrated.store;
        storeRef.current = nextStore;
        setStore(nextStore);
        safeLocalSet(STORAGE_KEY, JSON.stringify(nextStore));
        setHasUnsavedGithubChanges(false);
        setGithubSyncState('synced');
        setGithubSyncMessage(
          `Đã đồng bộ rev #${nextStore.rev} từ ${res.sourceLabel || 'GitHub'}`
        );
        if (!opts?.silent) {
          showToast(`Đã tải dữ liệu rev #${nextStore.rev} từ ${res.sourceLabel || 'GitHub'}.`);
        }
        return { ok: true, updated: true };
      }

      setGithubSyncState(hasUnsavedGithubChanges ? 'dirty' : 'synced');
      setGithubSyncMessage(
        `Đã kết nối ${res.sourceLabel || 'GitHub'} (bản máy hiện tại rev #${currentStore.rev} là mới nhất)`
      );
      if (!opts?.silent) {
        showToast(
          `Dữ liệu hiện tại (rev #${currentStore.rev}) đã bằng hoặc mới hơn GitHub (rev #${hydrated.remoteRev}).`
        );
      }
      return { ok: true, updated: false };
    },
    [hasUnsavedGithubChanges, showToast]
  );

  const exportGithubDataFile = useCallback(() => {
    const content = serializeStoreForGitHub(storeRef.current);
    downloadTextFile('ocean-edu-data.json', content);
    showToast('Đã tải file ocean-edu-data.json — đặt vào public/data/ocean-edu-data.json và commit lên GitHub.');
  }, [showToast]);

  const commitStore = useCallback(
    (updater: (prev: OceanStore) => OceanStore, auditAction?: string) => {
      setSyncState('saving');
      setStore((prev) => {
        const nextBase = updater(prev);
        const actor = session?.displayName || 'Admin';
        const auditLogs = auditAction
          ? [
              {
                id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                timestamp: nowTimestampShort(),
                actor,
                action: auditAction,
              },
              ...nextBase.auditLogs.slice(0, 29),
            ]
          : nextBase.auditLogs;

        const next: OceanStore = {
          ...nextBase,
          rev: prev.rev + 1,
          auditLogs,
        };
        storeRef.current = next;
        safeLocalSet(STORAGE_KEY, JSON.stringify(next));
        return next;
      });
      setHasUnsavedGithubChanges(true);
      setGithubSyncState((prev) => (prev === 'pushing' ? prev : 'dirty'));
      setGithubSyncMessage('Có thay đổi cục bộ chưa đẩy lên GitHub.');

      if (syncTimer.current) window.clearTimeout(syncTimer.current);
      syncTimer.current = window.setTimeout(() => {
        setSyncState('synced');
      }, 420);

      // Debounced automatic GitHub / Apps Script push when enabled & configured
      const cfg = githubConfigRef.current;
      if (cfg.autoPush && isGithubPushConfigured(cfg)) {
        if (autoPushTimer.current) window.clearTimeout(autoPushTimer.current);
        autoPushTimer.current = window.setTimeout(() => {
          void pushToGitHub({ silent: true });
        }, 2000);
      }
    },
    [session?.displayName, pushToGitHub]
  );

  // Persist initial seed if missing
  useEffect(() => {
    if (!safeLocalGet(STORAGE_KEY)) {
      safeLocalSet(STORAGE_KEY, JSON.stringify(store));
    }
  }, [store]);

  // Background pull from GitHub / static repo data on startup
  useEffect(() => {
    if (hasBootPulledRef.current) return;
    hasBootPulledRef.current = true;
    if (!githubConfigRef.current.autoPull) return;
    void pullFromGitHub({ force: false, silent: true });
  }, [pullFromGitHub]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      if (syncTimer.current) window.clearTimeout(syncTimer.current);
      if (autoPushTimer.current) window.clearTimeout(autoPushTimer.current);
    };
  }, []);

  const navigate = useCallback((page: AppPage, anchor?: string) => {
    setActivePage(page);
    setActiveAnchor(anchor || null);
    setNoticeOpen(false);
  }, []);

  const clearAnchor = useCallback(() => setActiveAnchor(null), []);

  const openStudent360 = useCallback((studentId: string) => {
    setSelectedStudentId(studentId);
    setActivePage('students');
    setActiveAnchor(null);
  }, []);

  const login = useCallback(
    (username: string, password: string, remember: boolean, autoLock30m: boolean) => {
      const trimmed = username.trim();
      const matched = store.accounts.find(
        (acc) => acc.username === trimmed && acc.password === password
      );
      if (!matched) {
        return {
          ok: false,
          error: 'Tên tài khoản hoặc mật khẩu quản trị chưa chính xác.',
        };
      }
      const nextSession: SessionUser = {
        username: matched.username,
        displayName: matched.displayName,
        initials: matched.initials,
        loginAt: new Date().toISOString(),
        remember,
        autoLock30m,
      };
      const serialized = JSON.stringify(nextSession);
      safeSessionSet(SESSION_KEY, serialized);
      if (remember) {
        safeLocalSet(SESSION_KEY, serialized);
      } else {
        safeLocalRemove(SESSION_KEY);
      }
      setSession(nextSession);
      setActivePage('dashboard');
      applySkinToDom(matched.appearance?.skin || 'default');
      showToast(`Chào mừng ${matched.displayName} quay trở lại.`);
      return { ok: true };
    },
    [store.accounts, showToast]
  );

  const logout = useCallback(() => {
    safeSessionRemove(SESSION_KEY);
    safeLocalRemove(SESSION_KEY);
    setSession(null);
    setSettingsOpen(false);
    setNoticeOpen(false);
    setClockOpen(false);
  }, []);

  const setSkin = useCallback(
    (skinId: string) => {
      const skin = SKIN_MAP[skinId] || SKIN_MAP.default;
      applySkinToDom(skin.id);
      const targetUser = session?.username || store.accounts[0]?.username;
      commitStore(
        (prev) => ({
          ...prev,
          accounts: prev.accounts.map((acc) =>
            acc.username === targetUser
              ? { ...acc, appearance: { skin: skin.id, iface: skin.iface } }
              : acc
          ),
        }),
        `Đổi giao diện sang ${skin.name}`
      );
      showToast(`Đã áp dụng skin: ${skin.name}`);
    },
    [session?.username, store.accounts, commitStore, showToast]
  );

  const updateSettingsTitle = useCallback(
    (title: string) => {
      commitStore(
        (prev) => ({
          ...prev,
          settings: { ...prev.settings, title: title.trim() || prev.settings.title },
        }),
        'Cập nhật tiêu đề hệ thống'
      );
      showToast('Đã lưu cài đặt hệ thống.');
    },
    [commitStore, showToast]
  );

  const toggleAutoSync = useCallback(
    (enabled: boolean) => {
      commitStore((prev) => ({
        ...prev,
        settings: { ...prev.settings, autoSync: enabled },
      }));
    },
    [commitStore]
  );

  const changeAdminPassword = useCallback(
    (oldPass: string, newPass: string) => {
      const targetUser = session?.username || store.accounts[0]?.username;
      const acc = store.accounts.find((a) => a.username === targetUser);
      if (!acc || acc.password !== oldPass) {
        return { ok: false, msg: 'Mật khẩu hiện tại không đúng.' };
      }
      if (newPass.trim().length < 6) {
        return { ok: false, msg: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' };
      }
      commitStore(
        (prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) =>
            a.username === targetUser ? { ...a, password: newPass.trim() } : a
          ),
        }),
        `Đổi mật khẩu Admin ${targetUser}`
      );
      return { ok: true, msg: 'Đã cập nhật mật khẩu Admin.' };
    },
    [session?.username, store.accounts, commitStore]
  );

  const addAdminAccount = useCallback(
    (username: string, displayName: string, password: string) => {
      const u = username.trim();
      if (!u || !displayName.trim() || password.trim().length < 6) {
        return { ok: false, msg: 'Vui lòng nhập đầy đủ mã, tên hiển thị và mật khẩu (≥6 ký tự).' };
      }
      if (store.accounts.some((a) => a.username === u)) {
        return { ok: false, msg: 'Mã tài khoản Admin đã tồn tại.' };
      }
      const words = displayName.trim().split(/\s+/);
      const initials =
        words.length > 1
          ? `${words[words.length - 2][0]}${words[words.length - 1][0]}`.toUpperCase()
          : displayName.trim().slice(0, 2).toUpperCase();
      commitStore(
        (prev) => ({
          ...prev,
          accounts: [
            ...prev.accounts,
            {
              username: u,
              password: password.trim(),
              displayName: displayName.trim(),
              initials,
              role: 'Admin',
              appearance: { skin: 'default', iface: 'classic' },
            },
          ],
        }),
        `Thêm tài khoản Admin nội bộ ${u}`
      );
      return { ok: true, msg: `Đã thêm tài khoản ${displayName.trim()}.` };
    },
    [store.accounts, commitStore]
  );

  const addClass = useCallback(
    (cls: Omit<ClassRecord, 'id'>) => {
      const id = `cls-${Date.now()}`;
      const record: ClassRecord = { ...cls, id };
      commitStore(
        (prev) => ({
          ...prev,
          classes: [record, ...prev.classes],
          sessionDates: {
            ...prev.sessionDates,
            [id]: [prev.settings.todayIso],
          },
        }),
        `Tạo lớp học mới ${record.name}`
      );
      setSelectedClassId(id);
      showToast(`Đã tạo lớp ${record.name}`);
      return record;
    },
    [commitStore, showToast]
  );

  const cloneClass = useCallback(
    (classId: string, newName: string) => {
      const orig = store.classes.find((c) => c.id === classId);
      if (!orig) return null;
      const newId = `cls-${Date.now()}`;
      const cloned: ClassRecord = {
        ...orig,
        id: newId,
        code: `${orig.code}-C`,
        name: newName.trim() || `${orig.name}_COPY`,
        startDate: store.settings.todayIso,
      };
      commitStore(
        (prev) => ({
          ...prev,
          classes: [cloned, ...prev.classes],
          sessionDates: {
            ...prev.sessionDates,
            [newId]: [prev.settings.todayIso],
          },
        }),
        `Nhân bản lớp ${orig.name} → ${cloned.name}`
      );
      setSelectedClassId(newId);
      showToast(`Đã nhân bản thành lớp ${cloned.name}`);
      return cloned;
    },
    [store.classes, store.settings.todayIso, commitStore, showToast]
  );

  const updateClass = useCallback(
    (classId: string, patch: Partial<ClassRecord>) => {
      commitStore(
        (prev) => ({
          ...prev,
          classes: prev.classes.map((c) => (c.id === classId ? { ...c, ...patch } : c)),
        }),
        `Cập nhật thông tin lớp ${classId}`
      );
    },
    [commitStore]
  );

  const addStudent = useCallback(
    (stu: Omit<StudentRecord, 'id' | 'transferHistory'>) => {
      const id = `stu-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const record: StudentRecord = {
        ...stu,
        id,
        transferHistory: [],
        archivePath: stu.archivePath || `img/${stu.code}.jpg`,
      };
      commitStore(
        (prev) => ({
          ...prev,
          students: [record, ...prev.students],
        }),
        `Thêm học viên ${record.fullName} (${record.code})`
      );
      showToast(`Đã thêm học viên ${record.fullName}`);
      return record;
    },
    [commitStore, showToast]
  );

  const updateStudent = useCallback(
    (studentId: string, patch: Partial<StudentRecord>) => {
      commitStore(
        (prev) => ({
          ...prev,
          students: prev.students.map((s) => (s.id === studentId ? { ...s, ...patch } : s)),
        }),
        `Cập nhật hồ sơ học viên`
      );
    },
    [commitStore]
  );

  const transferStudents = useCallback(
    (studentIds: string[], targetClassId: string, note?: string) => {
      const targetClass = store.classes.find((c) => c.id === targetClassId);
      if (!targetClass) return;
      const dateStr = '29/12/2026';
      commitStore(
        (prev) => ({
          ...prev,
          students: prev.students.map((s) => {
            if (!studentIds.includes(s.id)) return s;
            const prevClass = prev.classes.find((c) => c.id === s.classId)?.name || s.classId;
            if (s.classId === targetClassId) return s;
            return {
              ...s,
              previousClass: prevClass,
              classId: targetClassId,
              transferHistory: [
                {
                  date: dateStr,
                  fromClass: prevClass,
                  toClass: targetClass.name,
                  note,
                },
                ...s.transferHistory,
              ],
            };
          }),
        }),
        `Chuyển ${studentIds.length} học viên sang ${targetClass.name}`
      );
      showToast(`Đã chuyển ${studentIds.length} học viên sang ${targetClass.name}`);
    },
    [store.classes, commitStore, showToast]
  );

  const updateStudentPhoto = useCallback(
    (studentId: string, dataUrl: string) => {
      const stu = store.students.find((s) => s.id === studentId);
      if (!stu) return;
      const archivePath = `img/${stu.code}.jpg`;
      commitStore(
        (prev) => ({
          ...prev,
          students: prev.students.map((s) =>
            s.id === studentId ? { ...s, photoUrl: dataUrl, archivePath } : s
          ),
          photoArchive: {
            ...prev.photoArchive,
            updatedAt: new Date().toISOString(),
            map: {
              ...prev.photoArchive.map,
              [stu.code]: archivePath,
            },
          },
        }),
        `Cập nhật ảnh cho HV ${stu.code}`
      );
      showToast(`Đã cập nhật ảnh cho ${stu.code} (nhấn "Lưu vào img/" để ghi ra thư mục).`);
    },
    [store.students, commitStore, showToast]
  );

  const setAttendance = useCallback(
    (
      classId: string,
      dateIso: string,
      studentId: string,
      status: AttendanceCode,
      note?: string
    ) => {
      const key = `${classId}__${dateIso}`;
      commitStore((prev) => {
        const dayMap = prev.attendance[key] || {};
        const existing = dayMap[studentId];
        return {
          ...prev,
          sessionDates: {
            ...prev.sessionDates,
            [classId]: (prev.sessionDates[classId] || []).includes(dateIso)
              ? prev.sessionDates[classId]
              : [...(prev.sessionDates[classId] || []), dateIso].sort(),
          },
          attendance: {
            ...prev.attendance,
            [key]: {
              ...dayMap,
              [studentId]: {
                status,
                note: note !== undefined ? note : existing?.note,
              },
            },
          },
        };
      });
    },
    [commitStore]
  );

  const setAttendanceNote = useCallback(
    (classId: string, dateIso: string, studentId: string, note: string) => {
      const key = `${classId}__${dateIso}`;
      commitStore((prev) => {
        const dayMap = prev.attendance[key] || {};
        const existing = dayMap[studentId] || { status: 'P' as AttendanceCode };
        return {
          ...prev,
          attendance: {
            ...prev.attendance,
            [key]: {
              ...dayMap,
              [studentId]: { ...existing, note },
            },
          },
        };
      });
    },
    [commitStore]
  );

  const markAllPresent = useCallback(
    (classId: string, dateIso: string) => {
      const key = `${classId}__${dateIso}`;
      const clsStudents = store.students.filter(
        (s) => s.classId === classId && s.status !== 'Đã dừng' && s.status !== 'Lưu trữ'
      );
      commitStore(
        (prev) => {
          const dayMap = { ...(prev.attendance[key] || {}) };
          for (const s of clsStudents) {
            dayMap[s.id] = { ...(dayMap[s.id] || {}), status: 'P' };
          }
          const existingDates = prev.sessionDates[classId] || [];
          return {
            ...prev,
            sessionDates: {
              ...prev.sessionDates,
              [classId]: existingDates.includes(dateIso)
                ? existingDates
                : [...existingDates, dateIso].sort(),
            },
            attendance: {
              ...prev.attendance,
              [key]: dayMap,
            },
          };
        },
        `Điểm danh Có mặt tất cả (${clsStudents.length} HV)`
      );
      showToast(`Đã đánh dấu Có mặt cho ${clsStudents.length} học viên.`);
    },
    [store.students, commitStore, showToast]
  );

  const addSessionDate = useCallback(
    (classId: string, dateIso: string) => {
      commitStore(
        (prev) => {
          const existing = prev.sessionDates[classId] || [];
          if (existing.includes(dateIso)) return prev;
          return {
            ...prev,
            sessionDates: {
              ...prev.sessionDates,
              [classId]: [...existing, dateIso].sort(),
            },
          };
        },
        `Thêm buổi học ${dateIso}`
      );
      showToast(`Đã thêm cột buổi học ${dateIso}`);
    },
    [commitStore, showToast]
  );

  const addCareLog = useCallback(
    (entry: {
      studentId: string;
      classId: string;
      rank: CareRank;
      status: CareStatus;
      remarkTag?: RemarkTag;
      urgent?: boolean;
      content: string;
      evidenceUrl?: string;
    }) => {
      const newLog: CareLogEntry = {
        id: `care-${Date.now()}`,
        studentId: entry.studentId,
        classId: entry.classId,
        date: '29/12/2026',
        author: session?.displayName || 'Admin Quang Đức',
        rank: entry.rank,
        status: entry.status,
        remarkTag: entry.remarkTag,
        urgent: entry.urgent,
        content: entry.content,
        evidenceUrl: entry.evidenceUrl,
      };
      commitStore(
        (prev) => ({
          ...prev,
          careLogs: [newLog, ...prev.careLogs],
        }),
        'Ghi nhận tương tác & chăm sóc phụ huynh'
      );
      showToast('Đã lưu nhật ký tương tác.');
    },
    [session?.displayName, commitStore, showToast]
  );

  const updateCareLogStatus = useCallback(
    (logId: string, status: CareStatus) => {
      commitStore(
        (prev) => ({
          ...prev,
          careLogs: prev.careLogs.map((l) => (l.id === logId ? { ...l, status } : l)),
        }),
        `Cập nhật trạng thái follow-up → ${status}`
      );
      showToast(`Đã cập nhật trạng thái: ${status}`);
    },
    [commitStore, showToast]
  );

  const addHoliday = useCallback(
    (holiday: Omit<HolidayRecord, 'id' | 'status'>) => {
      const status: HolidayRecord['status'] =
        holiday.date >= store.settings.todayIso ? 'Đã áp dụng' : 'Đã qua';
      const newHoliday: HolidayRecord = {
        ...holiday,
        id: `hol-${Date.now()}`,
        status,
      };
      commitStore(
        (prev) => ({
          ...prev,
          holidays: [newHoliday, ...prev.holidays].sort((a, b) =>
            b.date.localeCompare(a.date)
          ),
        }),
        `Thêm ngày nghỉ lễ: ${holiday.name}`
      );
      showToast(`Đã thêm ngày nghỉ lễ: ${holiday.name}`);
    },
    [store.settings.todayIso, commitStore, showToast]
  );

  const deleteHoliday = useCallback(
    (holidayId: string) => {
      commitStore(
        (prev) => ({
          ...prev,
          holidays: prev.holidays.filter((h) => h.id !== holidayId),
        }),
        'Xóa ngày nghỉ lễ'
      );
      showToast('Đã xóa ngày nghỉ lễ.');
    },
    [commitStore, showToast]
  );

  const toggleHolidaySkip = useCallback(
    (holidayId: string) => {
      commitStore((prev) => ({
        ...prev,
        holidays: prev.holidays.map((h) =>
          h.id === holidayId ? { ...h, skipDenominator: !h.skipDenominator } : h
        ),
      }));
    },
    [commitStore]
  );

  const provisionPec = useCallback(
    (studentId: string, username?: string, password?: string) => {
      const stu = store.students.find((s) => s.id === studentId);
      if (!stu) return;
      const cls = store.classes.find((c) => c.id === stu.classId);
      const u = username?.trim() || generatePecUsername(stu.fullName, cls);
      const p = password?.trim() || generatePecPassword();
      commitStore(
        (prev) => ({
          ...prev,
          students: prev.students.map((s) =>
            s.id === studentId
              ? {
                  ...s,
                  pec: {
                    username: u,
                    password: p,
                    status: 'Đã kích hoạt',
                    issuedAt: '29/12/2026',
                  },
                }
              : s
          ),
        }),
        `Cấp tài khoản PEC cho ${stu.code} (${u})`
      );
      showToast(`Đã cấp PEC ${u} cho ${stu.fullName}`);
    },
    [store.students, store.classes, commitStore, showToast]
  );

  const provisionPecBulk = useCallback(
    (studentIds: string[]) => {
      let count = 0;
      commitStore(
        (prev) => ({
          ...prev,
          students: prev.students.map((s) => {
            if (!studentIds.includes(s.id) || s.pec) return s;
            const cls = prev.classes.find((c) => c.id === s.classId);
            count += 1;
            return {
              ...s,
              pec: {
                username: generatePecUsername(s.fullName, cls),
                password: generatePecPassword(),
                status: 'Đã kích hoạt',
                issuedAt: '29/12/2026',
              },
            };
          }),
        }),
        `Cấp PEC hàng loạt (${count} học viên)`
      );
      if (count > 0) showToast(`Đã cấp tài khoản PEC cho ${count} học viên.`);
      else showToast('Các học viên được chọn đều đã có PEC.');
      return count;
    },
    [commitStore, showToast]
  );

  const createRollbackSnapshot = useCallback(
    (label?: string) => {
      commitStore(
        (prev) => {
          const { snapshots, ...withoutSnaps } = prev;
          const payload = JSON.stringify(withoutSnaps);
          const snap = {
            id: `snap-${Date.now()}`,
            rev: prev.rev,
            createdAt: nowTimestampShort(),
            label: label || `Snapshot #${prev.rev}`,
            payload,
          };
          return {
            ...prev,
            snapshots: [snap, ...snapshots.slice(0, 9)],
          };
        },
        label || `Tạo Snapshot Rollback`
      );
      showToast('Đã tạo bản Snapshot Rollback an toàn.');
    },
    [commitStore, showToast]
  );

  const restoreSnapshot = useCallback(
    (snapshotId: string) => {
      const snap = store.snapshots.find((s) => s.id === snapshotId);
      if (!snap) return;
      try {
        const restored = JSON.parse(snap.payload) as OceanStore;
        commitStore(
          (prev) => ({
            ...restored,
            snapshots: prev.snapshots,
          }),
          `Hoàn tác về ${snap.label}`
        );
        showToast(`Đã hoàn tác về ${snap.label}`);
      } catch {
        showToast('Không thể đọc bản Snapshot.');
      }
    },
    [store.snapshots, commitStore, showToast]
  );

  const replaceStoreFromJson = useCallback(
    (rawJson: string, label = 'Nhập Snapshot JSON') => {
      try {
        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, error: 'Dữ liệu JSON không hợp lệ.' };
        }
        commitStore(
          (prev) => {
            const { snapshots, ...withoutSnaps } = prev;
            const autoBackup = {
              id: `snap-auto-${Date.now()}`,
              rev: prev.rev,
              createdAt: nowTimestampShort(),
              label: `Tự sao lưu trước #${prev.rev}`,
              payload: JSON.stringify(withoutSnaps),
            };
            const nativeConverted = tryParseNativeOceanExport(parsed, prev);
            if (nativeConverted) {
              return {
                ...nativeConverted,
                dataVersion: DATA_VERSION,
                storageKey: 'oceanEdu.v1',
                snapshots: [autoBackup, ...snapshots.slice(0, 9)],
              };
            }
            const asStore = parsed as Partial<OceanStore>;
            return {
              ...prev,
              ...asStore,
              dataVersion: DATA_VERSION,
              storageKey: 'oceanEdu.v1',
              settings: { ...prev.settings, ...(asStore.settings || {}) },
              accounts:
                asStore.accounts && asStore.accounts.length > 0
                  ? asStore.accounts
                  : prev.accounts,
              classes: Array.isArray(asStore.classes) ? asStore.classes : prev.classes,
              students: Array.isArray(asStore.students) ? asStore.students : prev.students,
              holidays: Array.isArray(asStore.holidays) ? asStore.holidays : prev.holidays,
              careLogs: Array.isArray(asStore.careLogs) ? asStore.careLogs : prev.careLogs,
              snapshots: [autoBackup, ...snapshots.slice(0, 9)],
            };
          },
          label
        );
        showToast('Đã tự sao lưu bản cũ và áp dụng dữ liệu mới.');
        return { ok: true };
      } catch (e) {
        return {
          ok: false,
          error: e instanceof Error ? e.message : 'Lỗi cú pháp JSON.',
        };
      }
    },
    [commitStore, showToast]
  );

  const mergeImportedStudents = useCallback(
    (rows: Partial<StudentRecord>[], mode: 'merge' | 'replace') => {
      let added = 0;
      let updated = 0;
      commitStore(
        (prev) => {
          const fallbackClassId = prev.classes[0]?.id || DEFAULT_CLASS_ID;
          const nextStudents = mode === 'replace' ? [] : [...prev.students];

          for (const row of rows) {
            if (!row.fullName && !row.code) continue;
            const code = (row.code || `26_${Math.floor(100000 + Math.random() * 899999)}`).trim();
            const existingIdx = nextStudents.findIndex((s) => s.code === code);
            if (existingIdx >= 0 && mode === 'merge') {
              nextStudents[existingIdx] = {
                ...nextStudents[existingIdx],
                ...row,
                code,
              };
              updated += 1;
            } else {
              nextStudents.unshift({
                id: `stu-imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                code,
                fullName: row.fullName || 'Học viên mới',
                englishName: row.englishName || '',
                gender: row.gender === 'Nữ' ? 'Nữ' : 'Nam',
                dob: row.dob || '01/01/2016',
                classId: row.classId || fallbackClassId,
                ec: row.ec || 'Mai',
                parentName: row.parentName || '',
                parentPhone: row.parentPhone || '',
                status: row.status || 'Đang học',
                enrolledAt: row.enrolledAt || '29/12/2026',
                textbookStatus: row.textbookStatus || 'Chưa phát',
                textbookTerm: row.textbookTerm || 'Kỳ 12/2026',
                pec: row.pec || null,
                transferHistory: [],
                basePresent: 0,
                baseTotal: 0,
                archivePath: `img/${code}.jpg`,
              });
              added += 1;
            }
          }
          return { ...prev, students: nextStudents };
        },
        `Nhập Excel/CSV (${mode === 'merge' ? 'Gộp' : 'Thay thế'}): +${added} mới, ${updated} cập nhật`
      );
      return { added, updated };
    },
    [commitStore]
  );

  const updatePhotoArchiveMap = useCallback(
    (map: Record<string, string>, totalBytes?: number) => {
      commitStore(
        (prev) => ({
          ...prev,
          photoArchive: {
            folder: 'img/',
            updatedAt: new Date().toISOString(),
            totalBytes: totalBytes ?? prev.photoArchive.totalBytes,
            map: { ...prev.photoArchive.map, ...map },
          },
        }),
        `Ánh xạ lại ${Object.keys(map).length} ảnh từ thư mục img/`
      );
    },
    [commitStore]
  );

  const resetToSeed = useCallback(() => {
    const seed = createSeedStore();
    safeLocalSet(STORAGE_KEY, JSON.stringify(seed));
    storeRef.current = seed;
    setStore(seed);
    setHasUnsavedGithubChanges(false);
    setGithubSyncState('idle');
    setSelectedClassId(DEFAULT_CLASS_ID);
    setSelectedStudentId(DEFAULT_STUDENT_ID);
    applySkinToDom('default');
    showToast('Đã khôi phục toàn bộ dữ liệu thực oceanEdu.v1.');
  }, [showToast]);

  const value = useMemo<OceanContextValue>(
    () => ({
      store,
      session,
      currentAdmin,
      activePage,
      activeAnchor,
      selectedClassId,
      selectedStudentId,
      syncState,
      githubConfig,
      githubSyncState,
      githubSyncMessage,
      hasUnsavedGithubChanges,
      githubConfiguredForPush,
      sidebarCollapsed,
      settingsOpen,
      clockOpen,
      noticeOpen,
      preview,
      gateConfirm,
      toastMessage,
      navigate,
      clearAnchor,
      setSelectedClassId,
      setSelectedStudentId,
      openStudent360,
      setSidebarCollapsed,
      setSettingsOpen,
      setClockOpen,
      setNoticeOpen,
      openPreview: setPreview,
      closePreview: () => setPreview(null),
      openGate: setGateConfirm,
      closeGate: () => setGateConfirm(null),
      showToast,
      login,
      logout,
      setSkin,
      updateSettingsTitle,
      toggleAutoSync,
      changeAdminPassword,
      addAdminAccount,
      addClass,
      cloneClass,
      updateClass,
      addStudent,
      updateStudent,
      transferStudents,
      updateStudentPhoto,
      setAttendance,
      setAttendanceNote,
      markAllPresent,
      addSessionDate,
      addCareLog,
      updateCareLogStatus,
      addHoliday,
      deleteHoliday,
      toggleHolidaySkip,
      provisionPec,
      provisionPecBulk,
      createRollbackSnapshot,
      restoreSnapshot,
      replaceStoreFromJson,
      mergeImportedStudents,
      updatePhotoArchiveMap,
      resetToSeed,
      updateGithubConfig,
      pullFromGitHub,
      pushToGitHub,
      exportGithubDataFile,
    }),
    [
      store,
      session,
      currentAdmin,
      activePage,
      activeAnchor,
      selectedClassId,
      selectedStudentId,
      syncState,
      githubConfig,
      githubSyncState,
      githubSyncMessage,
      hasUnsavedGithubChanges,
      githubConfiguredForPush,
      sidebarCollapsed,
      settingsOpen,
      clockOpen,
      noticeOpen,
      preview,
      gateConfirm,
      toastMessage,
      navigate,
      clearAnchor,
      openStudent360,
      showToast,
      login,
      logout,
      setSkin,
      updateSettingsTitle,
      toggleAutoSync,
      changeAdminPassword,
      addAdminAccount,
      addClass,
      cloneClass,
      updateClass,
      addStudent,
      updateStudent,
      transferStudents,
      updateStudentPhoto,
      setAttendance,
      setAttendanceNote,
      markAllPresent,
      addSessionDate,
      addCareLog,
      updateCareLogStatus,
      addHoliday,
      deleteHoliday,
      toggleHolidaySkip,
      provisionPec,
      provisionPecBulk,
      createRollbackSnapshot,
      restoreSnapshot,
      replaceStoreFromJson,
      mergeImportedStudents,
      updatePhotoArchiveMap,
      resetToSeed,
      updateGithubConfig,
      pullFromGitHub,
      pushToGitHub,
      exportGithubDataFile,
    ]
  );

  return <OceanContext.Provider value={value}>{children}</OceanContext.Provider>;
};

export function useOcean(): OceanContextValue {
  const ctx = useContext(OceanContext);
  if (!ctx) throw new Error('useOcean must be used within OceanProvider');
  return ctx;
}
