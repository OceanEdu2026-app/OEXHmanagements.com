import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Icon } from '../components/Icon';
import { useOcean } from '../context/OceanContext';
import { StudentRecord } from '../types/ocean';
import { detectGitHubRepoFromLocation, GithubSyncMode } from '../utils/githubStorage';
import {
  computeChecksum,
  computeHealthAudit,
  downloadTextFile,
} from '../utils/oceanMath';

type EditorTab = 'summary' | 'classes' | 'students' | 'remarks' | 'pec' | 'holidays' | 'accounts';

export const DataManager: React.FC = () => {
  const {
    store,
    activeAnchor,
    clearAnchor,
    githubConfig,
    githubSyncState,
    githubSyncMessage,
    hasUnsavedGithubChanges,
    githubConfiguredForPush,
    updateGithubConfig,
    pullFromGitHub,
    pushToGitHub,
    exportGithubDataFile,
    createRollbackSnapshot,
    restoreSnapshot,
    replaceStoreFromJson,
    mergeImportedStudents,
    updatePhotoArchiveMap,
    openGate,
    showToast,
  } = useOcean();

  const [showToken, setShowToken] = useState(false);
  const [commitNote, setCommitNote] = useState('');

  useEffect(() => {
    if (activeAnchor === 'github-sync') {
      document.getElementById('github-sync')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      clearAnchor();
    }
  }, [activeAnchor, clearAnchor]);

  const [editorTab, setEditorTab] = useState<EditorTab>('summary');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonDraft, setJsonDraft] = useState<string>(() =>
    JSON.stringify(
      {
        storageKey: 'oceanEdu.v1',
        rev: store.rev,
        classesCount: store.classes.length,
        activeStudents: store.students.filter((s) => s.status !== 'Đã dừng' && s.status !== 'Lưu trữ').length,
        archivedStudents: store.students.filter((s) => s.status === 'Lưu trữ').length,
        remarksCount: store.careLogs.length,
        personnelCount: store.personnel?.length || 0,
        holidays: store.holidays.map((h) => ({
          date: h.date,
          name: h.name,
          skipDenominator: h.skipDenominator,
        })),
      },
      null,
      2
    )
  );

  // SheetJS 4-step Excel/CSV Import Wizard
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [colMap, setColMap] = useState<{
    code: string;
    fullName: string;
    englishName: string;
    parentPhone: string;
  }>({ code: '', fullName: '', englishName: '', parentPhone: '' });
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');

  const jsonInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const imgDirFallbackRef = useRef<HTMLInputElement>(null);

  const health = useMemo(() => computeHealthAudit(store), [store]);
  const checksum = useMemo(() => computeChecksum(JSON.stringify(store)), [store]);

  const photoStats = useMemo(() => {
    const withPhoto = store.students.filter(
      (s) => Boolean(s.photoUrl) || Boolean(store.photoArchive.map[s.code])
    ).length;
    const missing = store.students.length - withPhoto;
    const sizeMb = (store.photoArchive.totalBytes / (1024 * 1024)).toFixed(1);
    return {
      withPhoto,
      missing,
      filesCount: Object.keys(store.photoArchive.map).length,
      sizeMb,
    };
  }, [store.students, store.photoArchive]);

  const loadEditorTab = (tab: EditorTab) => {
    setEditorTab(tab);
    setJsonError(null);
    if (tab === 'summary') {
      setJsonDraft(
        JSON.stringify(
          {
            storageKey: 'oceanEdu.v1',
            rev: store.rev,
            classesCount: store.classes.length,
            activeStudents: store.students.filter(
              (s) => s.status !== 'Đã dừng' && s.status !== 'Lưu trữ'
            ).length,
            archivedStudents: store.students.filter((s) => s.status === 'Lưu trữ').length,
            remarksCount: store.careLogs.length,
            personnelCount: store.personnel?.length || 0,
            holidays: store.holidays.map((h) => ({
              date: h.date,
              name: h.name,
              skipDenominator: h.skipDenominator,
            })),
          },
          null,
          2
        )
      );
    } else if (tab === 'classes') {
      setJsonDraft(JSON.stringify(store.classes, null, 2));
    } else if (tab === 'students') {
      setJsonDraft(JSON.stringify(store.students, null, 2));
    } else if (tab === 'remarks') {
      setJsonDraft(JSON.stringify(store.careLogs, null, 2));
    } else if (tab === 'pec') {
      setJsonDraft(
        JSON.stringify(
          store.students
            .filter((s) => s.pec !== null)
            .map((s) => ({ code: s.code, fullName: s.fullName, pec: s.pec })),
          null,
          2
        )
      );
    } else if (tab === 'holidays') {
      setJsonDraft(JSON.stringify(store.holidays, null, 2));
    } else if (tab === 'accounts') {
      setJsonDraft(JSON.stringify(store.accounts, null, 2));
    }
  };

  const handleExportFullJson = () => {
    const filename = `oceanEdu-v1-snapshot-rev${store.rev}.json`;
    downloadTextFile(filename, JSON.stringify(store, null, 2));
    showToast(`Đã xuất Full Snapshot: ${filename}`);
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || '');
      openGate({
        title: 'Xác nhận ghi đè dữ liệu (#gatebox)',
        description: `Hệ thống sẽ tự động tạo bản sao lưu khẩn cấp trong oceanEdu.v1 trước khi nạp "${file.name}".`,
        confirmLabel: 'Xác nhận thực thi',
        onConfirm: () => {
          const res = replaceStoreFromJson(content, `Nhập Snapshot ${file.name}`);
          if (!res.ok) showToast(`Lỗi nhập JSON: ${res.error}`);
        },
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportExcel = () => {
    const rows = store.students.map((s) => {
      const cls = store.classes.find((c) => c.id === s.classId);
      return {
        'Mã HV': s.code,
        'Họ tên': s.fullName,
        'Tên tiếng Anh': s.englishName,
        Lớp: cls?.name || '',
        'Giới tính': s.gender,
        'Ngày sinh': s.dob,
        EC: s.ec,
        'Phụ huynh': s.parentName,
        'SĐT PH': s.parentPhone,
        'Trạng thái': s.status,
        'Username PEC': s.pec?.username || '',
        'Giáo trình': s.textbookStatus,
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'HocVien');
    XLSX.writeFile(wb, `OceanEDU_BaoCao_rev${store.rev}.xlsx`);
    showToast(`Đã xuất báo cáo Excel (${rows.length} học viên).`);
  };

  const handleExcelFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          defval: '',
        });
        const cols = json.length > 0 ? Object.keys(json[0]) : [];
        setRawRows(json);
        setHeaders(cols);
        setColMap({
          code: cols.find((c) => /mã|code|id/i.test(c)) || cols[0] || '',
          fullName: cols.find((c) => /tên|name/i.test(c)) || cols[1] || '',
          englishName: cols.find((c) => /eng|anh/i.test(c)) || '',
          parentPhone: cols.find((c) => /sđt|phone|điện/i.test(c)) || '',
        });
        setWizardStep(2);
      } catch {
        showToast('Không thể đọc file Excel/CSV. Hãy kiểm tra định dạng.');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const duplicateInImportCount = useMemo(() => {
    if (!colMap.code) return 0;
    const existing = new Set(store.students.map((s) => s.code));
    return rawRows.filter((r) => existing.has(String(r[colMap.code] || '').trim())).length;
  }, [rawRows, colMap.code, store.students]);

  const handleExecuteExcelImport = () => {
    const mapped: Partial<StudentRecord>[] = rawRows.map((r) => ({
      code: colMap.code ? String(r[colMap.code] || '').trim() : undefined,
      fullName: colMap.fullName ? String(r[colMap.fullName] || '').trim() : 'Học viên',
      englishName: colMap.englishName ? String(r[colMap.englishName] || '').trim() : '',
      parentPhone: colMap.parentPhone ? String(r[colMap.parentPhone] || '').trim() : '',
    }));
    const res = mergeImportedStudents(mapped, importMode);
    setWizardOpen(false);
    setWizardStep(1);
    setRawRows([]);
    showToast(`Nhập hoàn tất: +${res.added} mới, ${res.updated} cập nhật.`);
  };

  const handlePickLocalImgDir = async () => {
    const w = window as unknown as {
      showDirectoryPicker?: (opts: { mode: string }) => Promise<{
        name: string;
        values: () => AsyncIterable<{
          kind: string;
          name: string;
          getFile: () => Promise<File>;
        }>;
      }>;
    };
    if (w.showDirectoryPicker) {
      try {
        const dirHandle = await w.showDirectoryPicker({ mode: 'readwrite' });
        const map: Record<string, string> = {};
        let totalBytes = 0;
        let count = 0;
        for await (const entry of dirHandle.values()) {
          if (entry.kind === 'file' && /\.(jpg|jpeg|png|webp)$/i.test(entry.name)) {
            const file = await entry.getFile();
            const code = entry.name.replace(/\.[^.]+$/, '');
            map[code] = `img/${entry.name}`;
            totalBytes += file.size;
            count += 1;
          }
        }
        updatePhotoArchiveMap(map, totalBytes);
        showToast(`Đã kết nối thư mục ${dirHandle.name}/ (${count} ảnh học viên).`);
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          showToast('Không thể truy cập thư mục img/.');
        }
      }
    } else {
      imgDirFallbackRef.current?.click();
    }
  };

  const handleImgDirFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) =>
      /\.(jpg|jpeg|png|webp)$/i.test(f.name)
    );
    const map: Record<string, string> = {};
    let totalBytes = 0;
    files.forEach((f) => {
      const code = f.name.replace(/\.[^.]+$/, '');
      map[code] = `img/${f.name}`;
      totalBytes += f.size;
    });
    updatePhotoArchiveMap(map, totalBytes);
    showToast(`Đã nạp danh sách ${files.length} ảnh từ thư mục img/ cục bộ.`);
    e.target.value = '';
  };

  const handleApplyJsonEdit = () => {
    try {
      const parsed = JSON.parse(jsonDraft);
      setJsonError(null);
      openGate({
        title: 'Xác nhận áp dụng chỉnh sửa JSON',
        description: `Hệ thống sẽ tự động sao lưu bản trước đó và cập nhật nhánh "${editorTab}" trong oceanEdu.v1.`,
        confirmLabel: 'Xác nhận ghi đè',
        onConfirm: () => {
          if (editorTab === 'summary') {
            showToast('Đang ở chế độ xem tóm tắt. Hãy chọn tab Classes/Students/Holidays để chỉnh sửa trực tiếp.');
            return;
          }
          const patch: Record<string, unknown> = {};
          if (editorTab === 'classes' && Array.isArray(parsed)) patch.classes = parsed;
          if (editorTab === 'students' && Array.isArray(parsed)) patch.students = parsed;
          if (editorTab === 'remarks' && Array.isArray(parsed)) patch.careLogs = parsed;
          if (editorTab === 'holidays' && Array.isArray(parsed)) patch.holidays = parsed;
          if (editorTab === 'accounts' && Array.isArray(parsed)) patch.accounts = parsed;
          replaceStoreFromJson(JSON.stringify(patch), `Sửa trực tiếp JSON (${editorTab})`);
        },
      });
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : 'Cú pháp JSON không hợp lệ.');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Sub-header */}
      <div className="px-gutter-lg py-gutter-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
        <h1 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Quản lý Data trực tiếp (<code className="font-mono">oceanEdu.v1</code>) &amp; Backup đa thiết bị
        </h1>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() =>
              showToast(
                `Kiểm tra xong: ${health.orphanStudents.length} mồ côi · ${health.duplicateCount} trùng mã · ${health.pecValid}/${health.pecTotal} liên kết PEC hợp lệ.`
              )
            }
            className="px-gutter-sm py-1.5 rounded border border-light-error text-light-error dark:border-dark-error dark:text-dark-error text-label-md hover:bg-light-error-container/20"
          >
            Kiểm tra sức khỏe Data
          </button>
          <button
            type="button"
            onClick={() => createRollbackSnapshot(`Snapshot #${store.rev}`)}
            className="px-gutter-md py-1.5 rounded bg-light-primary text-light-on-primary text-label-md hover:bg-light-primary-container"
          >
            Tạo Snapshot Rollback
          </button>
        </div>
      </div>

      <div className="flex-1 p-gutter-md lg:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        {/* GitHub Repository Save & Sync System */}
        <section
          id="github-sync"
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-start justify-between gap-gutter-md">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <Icon name="cloud_sync" className="text-[22px] text-light-primary dark:text-dark-primary" />
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Lưu &amp; Đồng bộ Data trực tiếp trên GitHub
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-label-sm font-medium ${
                    githubSyncState === 'error' || githubSyncState === 'conflict'
                      ? 'bg-light-error-container text-light-on-error-container'
                      : githubSyncState === 'pushing' || githubSyncState === 'pulling'
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
                      : hasUnsavedGithubChanges
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-success-container text-on-success-container'
                  }`}
                >
                  {githubSyncState === 'pushing'
                    ? 'Đang đẩy lên GitHub...'
                    : githubSyncState === 'pulling'
                    ? 'Đang tải từ GitHub...'
                    : githubSyncState === 'conflict'
                    ? 'Xung đột phiên bản'
                    : githubSyncState === 'error'
                    ? 'Lỗi kết nối'
                    : hasUnsavedGithubChanges
                    ? `Chưa lưu lên GitHub (rev #${store.rev})`
                    : `Đã đồng bộ (rev #${store.rev})`}
                </span>
              </div>
              <p className="text-body-sm text-light-on-surface-variant mt-1">
                Web đọc tệp dữ liệu chuẩn{' '}
                <code className="font-mono text-mono-sm px-1 py-0.5 rounded bg-light-surface-container dark:bg-dark-surface-container-high">
                  public/data/ocean-edu-data.json
                </code>{' '}
                ngay trên GitHub và cho phép lưu commit ngược lại repository mà không bị mất dữ liệu khi đổi máy hoặc xóa cache trình duyệt.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-label-sm">
              {(
                [
                  { id: 'github', label: 'GitHub Repository API' },
                  { id: 'script', label: 'Apps Script Bridge' },
                  { id: 'static', label: 'File tĩnh (Chỉ đọc)' },
                ] as Array<{ id: GithubSyncMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateGithubConfig({ mode: m.id })}
                  className={`px-3 py-1.5 rounded border transition-colors ${
                    githubConfig.mode === m.id
                      ? 'border-light-primary bg-light-primary/10 text-light-primary dark:text-dark-primary font-medium'
                      : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mode-specific configuration form */}
          {githubConfig.mode === 'github' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="text-label-sm text-light-on-surface-variant">GitHub Owner (User/Org)</span>
                <input
                  type="text"
                  value={githubConfig.owner}
                  onChange={(e) => updateGithubConfig({ owner: e.target.value })}
                  placeholder="vd: oceanedu-admin"
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2.5 py-1.5 text-body-sm font-mono"
                />
              </label>
              <label className="md:col-span-3 flex flex-col gap-1">
                <span className="text-label-sm text-light-on-surface-variant">Tên Repository</span>
                <input
                  type="text"
                  value={githubConfig.repo}
                  onChange={(e) => updateGithubConfig({ repo: e.target.value })}
                  placeholder="vd: ocean-edu-management"
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2.5 py-1.5 text-body-sm font-mono"
                />
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="text-label-sm text-light-on-surface-variant">Nhánh (Branch)</span>
                <input
                  type="text"
                  value={githubConfig.branch}
                  onChange={(e) => updateGithubConfig({ branch: e.target.value })}
                  placeholder="main"
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2.5 py-1.5 text-body-sm font-mono"
                />
              </label>
              <label className="md:col-span-4 flex flex-col gap-1">
                <span className="text-label-sm text-light-on-surface-variant">Đường dẫn tệp Data trong Repo</span>
                <input
                  type="text"
                  value={githubConfig.filePath}
                  onChange={(e) => updateGithubConfig({ filePath: e.target.value })}
                  placeholder="public/data/ocean-edu-data.json"
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2.5 py-1.5 text-body-sm font-mono"
                />
              </label>

              <div className="md:col-span-7 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-label-sm text-light-on-surface-variant">
                    GitHub Personal Access Token (Fine-Grained PAT — quyền Contents: Read &amp; Write)
                  </span>
                  {githubConfig.token && (
                    <button
                      type="button"
                      onClick={() => {
                        updateGithubConfig({ token: '' });
                        showToast('Đã xóa GitHub Token khỏi trình duyệt này.');
                      }}
                      className="text-label-sm text-light-error hover:underline"
                    >
                      Xóa Token
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type={showToken ? 'text' : 'password'}
                    autoComplete="off"
                    value={githubConfig.token}
                    onChange={(e) => updateGithubConfig({ token: e.target.value })}
                    placeholder="github_pat_... (chỉ lưu cục bộ trên trình duyệt này)"
                    className="flex-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2.5 py-1.5 text-body-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    aria-label={showToken ? 'Ẩn Token' : 'Hiện Token'}
                    className="px-2.5 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-label-sm"
                  >
                    <Icon name={showToken ? 'visibility_off' : 'visibility'} className="text-[16px]" />
                  </button>
                </div>
                <p className="text-[12px] text-light-on-surface-variant">
                  Bảo mật: Token chỉ lưu trong trình duyệt này (<code className="font-mono">oceanEdu.githubSync.v1</code>), tuyệt đối không ghi vào commit GitHub hay file JSON xuất ra.
                </p>
              </div>

              <div className="md:col-span-5 flex flex-col gap-1">
                <span className="text-label-sm text-light-on-surface-variant">
                  Ghi chú Commit (tùy chọn)
                </span>
                <input
                  type="text"
                  value={commitNote}
                  onChange={(e) => setCommitNote(e.target.value)}
                  placeholder={`chore(data): save ocean-edu-data rev #${store.rev}`}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2.5 py-1.5 text-body-sm"
                />
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      const detected = detectGitHubRepoFromLocation();
                      if (detected) {
                        updateGithubConfig({ owner: detected.owner, repo: detected.repo });
                        showToast(`Đã tự nhận diện repo ${detected.owner}/${detected.repo}.`);
                      } else {
                        showToast('Đang chạy ngoài *.github.io — vui lòng nhập tay Owner và Tên Repo.');
                      }
                    }}
                    className="text-[12px] text-light-primary hover:underline"
                  >
                    Tự nhận diện từ URL GitHub Pages
                  </button>
                  {githubConfig.lastSha && (
                    <span className="font-mono text-[11px] text-light-on-surface-variant">
                      SHA: {githubConfig.lastSha.slice(0, 7)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {githubConfig.mode === 'script' && (
            <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-label-sm text-light-on-surface-variant">
                  Google Apps Script Web App URL (kết thúc bằng /exec)
                </span>
                <input
                  type="url"
                  value={githubConfig.scriptUrl}
                  onChange={(e) => updateGithubConfig({ scriptUrl: e.target.value })}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2.5 py-1.5 text-body-sm font-mono"
                />
              </label>
              <p className="text-[12px] text-light-on-surface-variant">
                Dùng cầu nối Google Apps Script để đồng bộ đa thiết bị qua GET/POST mà không cần lưu GitHub PAT trên trình duyệt.
              </p>
            </div>
          )}

          {githubConfig.mode === 'static' && (
            <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-body-sm text-light-on-surface-variant">
              Đang đọc dữ liệu trực tiếp từ tệp tĩnh{' '}
              <code className="font-mono text-mono-sm">./data/ocean-edu-data.json</code> cùng thư mục web. Sau khi chỉnh sửa, bạn có thể bấm{' '}
              <strong>&ldquo;Tải ocean-edu-data.json&rdquo;</strong> và tải lên{' '}
              <code className="font-mono text-mono-sm">public/data/ocean-edu-data.json</code> trên GitHub, hoặc chuyển sang tab{' '}
              <strong>GitHub Repository API</strong> để lưu tự động chỉ với 1 bấm nút.
            </div>
          )}

          {/* Sync options & live status message */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-md text-body-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={githubConfig.autoPull}
                  onChange={(e) => updateGithubConfig({ autoPull: e.target.checked })}
                />
                <span>Tự động tải dữ liệu mới từ GitHub khi mở web</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={githubConfig.autoPush}
                  disabled={!githubConfiguredForPush}
                  onChange={(e) => updateGithubConfig({ autoPush: e.target.checked })}
                />
                <span className={!githubConfiguredForPush ? 'opacity-60' : ''}>
                  Tự động đẩy lên GitHub sau mỗi lần sửa (2 giây)
                </span>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-body-sm text-light-on-surface-variant">
              {githubSyncMessage && <span>{githubSyncMessage}</span>}
              {githubConfig.lastCommitUrl && (
                <a
                  href={githubConfig.lastCommitUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-light-primary hover:underline font-medium"
                >
                  Xem commit
                </a>
              )}
            </div>
          </div>

          {/* Conflict Resolution Banner */}
          {githubSyncState === 'conflict' && (
            <div className="p-gutter-sm rounded bg-light-error-container/40 border border-light-error text-body-sm flex flex-wrap items-center justify-between gap-2">
              <span className="text-light-error dark:text-dark-error font-medium">
                Phát hiện dữ liệu trên GitHub vừa được cập nhật từ máy khác. Chọn tải bản mới hoặc ghi đè bằng dữ liệu máy này:
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void pullFromGitHub({ force: true })}
                  className="px-3 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-label-sm"
                >
                  Tải bản mới từ GitHub
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void pushToGitHub({
                      message: commitNote.trim() || undefined,
                      forceOverwrite: true,
                    })
                  }
                  className="px-3 py-1 rounded bg-light-error text-light-on-error text-label-sm"
                >
                  Ghi đè bản máy này lên GitHub
                </button>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-1 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                disabled={
                  githubSyncState === 'pushing' ||
                  githubSyncState === 'pulling' ||
                  githubConfig.mode === 'static'
                }
                onClick={() => {
                  void pushToGitHub({ message: commitNote.trim() || undefined }).then((r) => {
                    if (r.ok) setCommitNote('');
                  });
                }}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md hover:bg-light-primary-container disabled:opacity-50"
              >
                <Icon name="cloud_upload" className="text-[18px]" />
                <span>
                  {githubSyncState === 'pushing' ? 'Đang đẩy lên GitHub...' : 'Lưu lên GitHub ngay'}
                </span>
              </button>
              <button
                type="button"
                disabled={githubSyncState === 'pushing' || githubSyncState === 'pulling'}
                onClick={() => {
                  if (hasUnsavedGithubChanges) {
                    openGate({
                      title: 'Tải lại dữ liệu từ GitHub?',
                      description:
                        'Bạn đang có thay đổi cục bộ chưa đẩy lên GitHub. Hệ thống sẽ thay thế bằng dữ liệu mới nhất trên GitHub.',
                      confirmLabel: 'Tải từ GitHub',
                      onConfirm: () => {
                        void pullFromGitHub({ force: true });
                      },
                    });
                  } else {
                    void pullFromGitHub({ force: true });
                  }
                }}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low disabled:opacity-50"
              >
                <Icon name="cloud_download" className="text-[18px]" />
                <span>Tải mới nhất từ GitHub</span>
              </button>
              <button
                type="button"
                onClick={exportGithubDataFile}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low"
              >
                <Icon name="file_save" className="text-[18px]" />
                <span>Tải ocean-edu-data.json (Commit thủ công)</span>
              </button>
            </div>
            <span className="text-[12px] text-light-on-surface-variant">
              Deploy GitHub Pages: <strong>Settings → Pages → Source: GitHub Actions</strong> (đã cấu hình sẵn workflow)
            </span>
          </div>
        </section>

        {/* Backup, Sync & Multi-device Transfer Hub */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
          {/* Full JSON Snapshot */}
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Xuất / Nhập JSON Snapshot
                </h2>
                <p className="text-body-sm text-light-on-surface-variant">
                  Hỗ trợ cả Snapshot hệ thống và file gốc <code className="font-mono text-[12px]">ocean-edu-data.json</code>, <code className="font-mono text-[12px]">ocean-edu-classes.json</code>, <code className="font-mono text-[12px]">ocean-edu-remarks.json</code>.
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-success-container text-on-success-container font-mono text-mono-sm shrink-0">
                schema v{store.appVersion}
              </span>
            </div>
            <div className="p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface-variant break-all">
              Metadata: v{store.appVersion} · classes={store.classes.length} · students={store.students.filter((s) => s.status !== 'Lưu trữ').length} (+{store.students.filter((s) => s.status === 'Lưu trữ').length} archive) · remarks={store.careLogs.length} · rev={store.rev} · {checksum}
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handleExportFullJson}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md hover:bg-light-primary-container"
              >
                <Icon name="download" className="text-[18px]" />
                <span>Xuất Full Snapshot (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low"
              >
                <Icon name="upload_file" className="text-[18px]" />
                <span>Nhập Snapshot (Tự backup trước)</span>
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={handleImportJsonFile}
              />
            </div>
          </article>

          {/* Excel/CSV Wizard (SheetJS) */}
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Xuất / Nhập Excel &amp; CSV (SheetJS)
                </h2>
                <p className="text-body-sm text-light-on-surface-variant">
                  Wizard 4 bước: Tải file → Ánh xạ cột → Kiểm tra trùng → Gộp (Merge) hoặc Thay thế.
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container font-mono text-mono-sm shrink-0">
                xlsx
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-label-sm">
              {['1. Tải file', '2. Ánh xạ cột', '3. Kiểm tra trùng', '4. Thực thi'].map(
                (step, idx) => (
                  <React.Fragment key={step}>
                    <span
                      className={`px-2 py-1 rounded ${
                        idx === 0
                          ? 'bg-light-primary/10 text-light-primary dark:text-dark-primary font-medium'
                          : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant'
                      }`}
                    >
                      {step}
                    </span>
                    {idx < 3 && <span>→</span>}
                  </React.Fragment>
                )
              )}
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low"
              >
                <Icon name="table_view" className="text-[18px]" />
                <span>Xuất báo cáo Excel</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setWizardStep(1);
                  setWizardOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low"
              >
                <Icon name="upload" className="text-[18px]" />
                <span>Mở Wizard nhập Excel</span>
              </button>
            </div>
          </article>
        </section>

        {/* Student Photo Archive (img/ folder) */}
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-start justify-between gap-gutter-md">
            <div>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Kho ảnh Học viên (Thư mục{' '}
                  <code className="font-mono text-mono-sm px-1.5 py-0.5 rounded bg-light-surface-container dark:bg-dark-surface-container-high">
                    img/
                  </code>
                  )
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container text-label-sm">
                  {photoStats.withPhoto} / {store.students.length} HV đã có ảnh
                </span>
              </div>
              <p className="text-body-sm text-light-on-surface-variant mt-1">
                Ảnh học viên được lưu archive theo mã (<code className="font-mono text-mono-sm">img/&lt;mã_hv&gt;.jpg</code>) trong cùng thư mục hệ thống để không bị mất ảnh khi chuyển thiết bị hoặc xóa cache trình duyệt.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handlePickLocalImgDir}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md hover:bg-light-primary-container"
              >
                <Icon name="folder_open" className="text-[18px]" />
                <span>Chọn thư mục img/ cục bộ</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(
                    `img-archive-manifest-rev${store.rev}.json`,
                    JSON.stringify(store.photoArchive, null, 2)
                  );
                  showToast('Đã tải manifest danh mục ảnh img/.');
                }}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low"
              >
                <Icon name="archive" className="text-[18px]" />
                <span>Tải Manifest img/ (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const autoMap: Record<string, string> = {};
                  store.students.forEach((s) => {
                    if (store.photoArchive.map[s.code]) {
                      autoMap[s.code] = `img/${s.code}.jpg`;
                    }
                  });
                  updatePhotoArchiveMap(autoMap);
                  showToast(`Đã ánh xạ lại ${Object.keys(autoMap).length} ảnh theo mã HV.`);
                }}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low"
              >
                <Icon name="sync" className="text-[18px]" />
                <span>Ánh xạ lại theo mã HV</span>
              </button>
              <input
                ref={imgDirFallbackRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={handleImgDirFallback}
                {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm font-mono text-mono-sm">
            <div className="p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant">
              Đường dẫn chuẩn: ./img/24_0015871.jpg
            </div>
            <div className="p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant">
              Dung lượng kho ảnh: ~{photoStats.sizeMb} MB ({photoStats.filesCount} tệp)
            </div>
            <div className="p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-warning dark:text-amber-400 font-medium">
              {photoStats.missing} học viên chưa có ảnh trong img/
            </div>
          </div>
        </section>

        {/* Direct Data Editor & Health Check */}
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden">
          <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Trình duyệt &amp; Chỉnh sửa Data trực tiếp (oceanEdu.v1)
              </h2>
              <p className="text-body-sm text-light-on-surface-variant">
                Hỗ trợ JSON validator, xác nhận trước ghi đè và hoàn tác (Rollback) tức thì.
              </p>
            </div>
            <div className="flex flex-wrap gap-1 text-label-sm">
              {(
                [
                  { id: 'summary', label: 'Tóm tắt' },
                  { id: 'classes', label: `Classes (${store.classes.length})` },
                  { id: 'students', label: `Students (${store.students.length})` },
                  { id: 'remarks', label: `Remarks (${store.careLogs.length})` },
                  { id: 'pec', label: `PEC (${health.pecTotal})` },
                  { id: 'holidays', label: `Holidays (${store.holidays.length})` },
                  { id: 'accounts', label: `Accounts (${store.accounts.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => loadEditorTab(tab.id)}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    editorTab === tab.id
                      ? 'bg-light-primary/15 text-light-primary dark:text-dark-primary font-medium'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface-variant'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </header>

          <div className="p-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
            <div className="lg:col-span-7 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="json-editor"
                  className="text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  JSON Viewer / Editor (Có kiểm tra cú pháp)
                </label>
                {editorTab !== 'summary' && editorTab !== 'pec' && (
                  <button
                    type="button"
                    onClick={handleApplyJsonEdit}
                    className="px-3 py-1 rounded bg-light-primary text-light-on-primary text-label-sm"
                  >
                    Áp dụng JSON
                  </button>
                )}
              </div>
              <textarea
                id="json-editor"
                rows={12}
                value={jsonDraft}
                onChange={(e) => {
                  setJsonDraft(e.target.value);
                  try {
                    JSON.parse(e.target.value);
                    setJsonError(null);
                  } catch (err) {
                    setJsonError(
                      err instanceof Error ? err.message : 'Lỗi cú pháp JSON'
                    );
                  }
                }}
                className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-mono-sm p-gutter-md text-light-on-surface dark:text-dark-on-surface"
              />
              {jsonError && (
                <p className="text-body-sm text-light-error dark:text-dark-error">
                  Lỗi cú pháp: {jsonError}
                </p>
              )}
            </div>

            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                <p className="text-label-md text-light-on-surface dark:text-dark-on-surface mb-1">
                  Kiểm tra sức khỏe dữ liệu
                </p>
                <ul className="text-body-sm text-light-on-surface-variant space-y-1">
                  <li>• {health.orphanStudents.length} học viên mồ côi không lớp</li>
                  <li>• {health.duplicateCount} mã học viên nghi ngờ trùng lặp</li>
                  <li>
                    • {health.pecTotal > 0 ? Math.round((health.pecValid / health.pecTotal) * 100) : 100}% khóa liên kết PEC ↔ Học viên hợp lệ
                  </li>
                </ul>
              </div>

              {store.snapshots.length > 0 && (
                <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                  <p className="text-label-md text-light-on-surface dark:text-dark-on-surface mb-2">
                    Bản sao lưu Rollback ({store.snapshots.length})
                  </p>
                  <div className="space-y-1.5 max-h-28 overflow-y-auto">
                    {store.snapshots.map((snap) => (
                      <div
                        key={snap.id}
                        className="flex items-center justify-between gap-2 text-body-sm"
                      >
                        <span className="font-mono text-mono-sm truncate">
                          {snap.createdAt} · {snap.label}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            openGate({
                              title: `Hoàn tác về ${snap.label}`,
                              description: 'Dữ liệu hiện tại sẽ được khôi phục về mốc Snapshot này.',
                              confirmLabel: 'Hoàn tác ngay',
                              onConfirm: () => restoreSnapshot(snap.id),
                            })
                          }
                          className="text-label-sm text-light-primary hover:underline shrink-0"
                        >
                          Khôi phục
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                <p className="text-label-md text-light-on-surface dark:text-dark-on-surface mb-1">
                  Nhật ký thay đổi (Audit Log)
                </p>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {store.auditLogs.slice(0, 8).map((aud) => (
                    <p
                      key={aud.id}
                      className="text-body-sm text-light-on-surface-variant font-mono"
                    >
                      {aud.timestamp} · {aud.action}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 4-Step SheetJS Import Wizard Modal */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant rounded-lg p-gutter-lg w-full max-w-xl shadow-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md">
                Wizard nhập Excel / CSV — Bước {wizardStep}/4
              </h2>
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="w-8 h-8 rounded hover:bg-light-surface-container-low inline-flex items-center justify-center"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>

            {wizardStep === 1 && (
              <div className="py-6 text-center border-2 border-dashed border-light-outline-variant rounded-md flex flex-col items-center gap-3">
                <Icon name="upload_file" className="text-[36px] text-light-primary" />
                <p className="text-body-md">Chọn file .xlsx, .xls hoặc .csv chứa danh sách học viên</p>
                <button
                  type="button"
                  onClick={() => excelInputRef.current?.click()}
                  className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md"
                >
                  Chọn tệp từ máy
                </button>
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  hidden
                  onChange={handleExcelFileSelected}
                />
              </div>
            )}

            {wizardStep === 2 && (
              <div className="flex flex-col gap-gutter-sm">
                <p className="text-body-sm text-light-on-surface-variant">
                  Tìm thấy <strong>{rawRows.length}</strong> dòng. Hãy ánh xạ các cột tương ứng:
                </p>
                {(
                  [
                    { key: 'code', label: 'Mã học viên' },
                    { key: 'fullName', label: 'Họ và tên' },
                    { key: 'englishName', label: 'Tên tiếng Anh' },
                    { key: 'parentPhone', label: 'Số điện thoại PH' },
                  ] as const
                ).map((field) => (
                  <label key={field.key} className="grid grid-cols-2 items-center gap-2">
                    <span className="text-label-sm">{field.label}</span>
                    <select
                      value={colMap[field.key]}
                      onChange={(e) =>
                        setColMap((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2 py-1.5 text-body-sm"
                    >
                      <option value="">(Bỏ qua)</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(1)}
                    className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
                  >
                    Quay lại
                  </button>
                  <button
                    type="button"
                    onClick={() => setWizardStep(3)}
                    className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
                  >
                    Tiếp tục
                  </button>
                </div>
              </div>
            )}

            {wizardStep === 3 && (
              <div className="flex flex-col gap-gutter-sm">
                <p className="text-body-md">
                  Phát hiện <strong>{duplicateInImportCount}</strong> mã học viên trùng với hệ thống hiện có trong tổng số <strong>{rawRows.length}</strong> dòng.
                </p>
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-2 p-2 rounded border border-light-outline-variant cursor-pointer">
                    <input
                      type="radio"
                      name="imp-mode"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                    />
                    <span className="text-body-sm">
                      <strong>Gộp (Merge):</strong> Cập nhật học viên trùng mã và thêm mới các dòng còn lại
                    </span>
                  </label>
                  <label className="flex items-center gap-2 p-2 rounded border border-light-outline-variant cursor-pointer">
                    <input
                      type="radio"
                      name="imp-mode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                    />
                    <span className="text-body-sm">
                      <strong>Thay thế (Replace):</strong> Ghi đè danh sách học viên bằng tệp này
                    </span>
                  </label>
                </div>
                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(2)}
                    className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
                  >
                    Quay lại
                  </button>
                  <button
                    type="button"
                    onClick={() => setWizardStep(4)}
                    className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
                  >
                    Xem xác nhận
                  </button>
                </div>
              </div>
            )}

            {wizardStep === 4 && (
              <div className="flex flex-col gap-gutter-md">
                <p className="text-body-md">
                  Sẵn sàng thực thi chế độ{' '}
                  <strong>{importMode === 'merge' ? 'Gộp (Merge)' : 'Thay thế (Replace)'}</strong>{' '}
                  cho <strong>{rawRows.length}</strong> học viên vào{' '}
                  <code className="font-mono">oceanEdu.v1</code>.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(3)}
                    className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
                  >
                    Quay lại
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteExcelImport}
                    className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
                  >
                    Thực thi nhập dữ liệu
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
