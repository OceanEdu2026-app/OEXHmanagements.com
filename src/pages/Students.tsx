import React, { useMemo, useRef, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { useOcean } from '../context/OceanContext';
import { StudentStatus, TextbookStatus } from '../types/ocean';
import {
  computeHealthAudit,
  computeStudentAttendance,
  getRemarkTagMeta,
  removeVietnameseTones,
} from '../utils/oceanMath';

type ProfileTab = 'overview' | 'attendance' | 'care' | 'curriculum';

export const Students: React.FC = () => {
  const {
    store,
    selectedStudentId,
    setSelectedStudentId,
    navigate,
    openPreview,
    addStudent,
    updateStudent,
    updateStudentPhoto,
    transferStudents,
    provisionPec,
    showToast,
  } = useOcean();

  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ENROLLED' | 'ALL' | StudentStatus>('ENROLLED');
  const [onlyAbsentAlert, setOnlyAbsentAlert] = useState(false);
  const [onlyMissingPec, setOnlyMissingPec] = useState(false);
  const [onlyDuplicate, setOnlyDuplicate] = useState(false);
  const [profileTab, setProfileTab] = useState<ProfileTab>('overview');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEng, setNewEng] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newClassId, setNewClassId] = useState(store.classes[0]?.id || '');
  const [newParent, setNewParent] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEc, setNewEc] = useState('Mai');

  const [transferOpen, setTransferOpen] = useState(false);
  const [targetClassId, setTargetClassId] = useState('');

  const photoInputRef = useRef<HTMLInputElement>(null);

  const health = useMemo(() => computeHealthAudit(store), [store]);

  const counts = useMemo(() => {
    const enrolled = store.students.filter((s) => s.status !== 'Lưu trữ');
    const archived = store.students.length - enrolled.length;
    const absentCount = enrolled.filter(
      (s) => s.status !== 'Đã dừng' && computeStudentAttendance(store, s).alertAbsent
    ).length;
    return {
      enrolled: enrolled.length,
      archived,
      absentCount,
      missingPec: health.missingPecCount,
      duplicate: Object.keys(health.duplicateCodeGroups).length,
    };
  }, [store, health]);

  const filteredStudents = useMemo(() => {
    const q = removeVietnameseTones(query.trim());
    return store.students.filter((s) => {
      if (classFilter !== 'ALL' && s.classId !== classFilter) return false;
      if (statusFilter === 'ENROLLED' && s.status === 'Lưu trữ') return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'ENROLLED' && s.status !== statusFilter)
        return false;
      if (onlyAbsentAlert && (s.status === 'Lưu trữ' || !computeStudentAttendance(store, s).alertAbsent))
        return false;
      if (onlyMissingPec && (s.status === 'Lưu trữ' || s.pec !== null)) return false;
      if (onlyDuplicate && !health.duplicateCodeGroups[s.code]) return false;
      if (q) {
        const hay = removeVietnameseTones(
          `${s.fullName} ${s.englishName} ${s.code} ${s.parentPhone} ${s.parentName} ${s.ec}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    store,
    query,
    classFilter,
    statusFilter,
    onlyAbsentAlert,
    onlyMissingPec,
    onlyDuplicate,
    health,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedStudents = useMemo(
    () => filteredStudents.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredStudents, safePage]
  );

  const activeStudent =
    store.students.find((s) => s.id === selectedStudentId) ||
    filteredStudents[0] ||
    store.students[0];

  const activeClass = store.classes.find((c) => c.id === activeStudent?.classId);
  const activeStats = activeStudent
    ? computeStudentAttendance(store, activeStudent)
    : { present: 0, total: 0, pct: 100, unexcusedCount: 0, consecutiveAbsences: 0, alertAbsent: false };
  const activeCareLogs = store.careLogs.filter((l) => l.studentId === activeStudent?.id);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeStudent) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (typeof dataUrl === 'string') {
        updateStudentPhoto(activeStudent.id, dataUrl);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveToImgFolder = async () => {
    if (!activeStudent) return;
    const w = window as unknown as {
      showDirectoryPicker?: (opts: { mode: string }) => Promise<{
        name: string;
        getFileHandle: (
          name: string,
          opts: { create: boolean }
        ) => Promise<{
          createWritable: () => Promise<{
            write: (data: Blob) => Promise<void>;
            close: () => Promise<void>;
          }>;
        }>;
      }>;
    };
    if (w.showDirectoryPicker && activeStudent.photoUrl) {
      try {
        const dirHandle = await w.showDirectoryPicker({ mode: 'readwrite' });
        const fileHandle = await dirHandle.getFileHandle(`${activeStudent.code}.jpg`, {
          create: true,
        });
        const writable = await fileHandle.createWritable();
        const resp = await fetch(activeStudent.photoUrl);
        await writable.write(await resp.blob());
        await writable.close();
        showToast(`Đã lưu ${activeStudent.code}.jpg vào thư mục ${dirHandle.name}/.`);
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          showToast('Không thể ghi trực tiếp vào thư mục img/.');
        }
      }
    } else {
      showToast(
        'Trình duyệt không hỗ trợ ghi thư mục trực tiếp; hãy dùng mục Archive img/ ở Quản lý Data.'
      );
    }
  };

  const handlePrintProfile = () => {
    if (!activeStudent) return;
    const root = document.getElementById('print-root');
    if (root) {
      root.innerHTML = `
        <div style="font-family: 'Be Vietnam Pro', sans-serif; color: #181C20;">
          <h1 style="font-size: 20px; font-weight: 700; margin-bottom: 4px;">HỒ SƠ HỌC VIÊN 360° — OCEAN EDU</h1>
          <p style="font-size: 13px; color: #404750; margin-bottom: 16px;">Mã học viên: ${activeStudent.code} · Lớp: ${activeClass?.name || ''}</p>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tr><td style="padding: 6px; border: 1px solid #C0C7D2;"><strong>Họ tên</strong></td><td style="padding: 6px; border: 1px solid #C0C7D2;">${activeStudent.fullName} (${activeStudent.englishName || '—'})</td></tr>
            <tr><td style="padding: 6px; border: 1px solid #C0C7D2;"><strong>Ngày sinh / Giới tính</strong></td><td style="padding: 6px; border: 1px solid #C0C7D2;">${activeStudent.dob} · ${activeStudent.gender}</td></tr>
            <tr><td style="padding: 6px; border: 1px solid #C0C7D2;"><strong>Phụ huynh / SĐT</strong></td><td style="padding: 6px; border: 1px solid #C0C7D2;">${activeStudent.parentName} · ${activeStudent.parentPhone}</td></tr>
            <tr><td style="padding: 6px; border: 1px solid #C0C7D2;"><strong>Chuyên cần</strong></td><td style="padding: 6px; border: 1px solid #C0C7D2;">${activeStats.present}/${activeStats.total} buổi (${activeStats.pct}%)</td></tr>
            <tr><td style="padding: 6px; border: 1px solid #C0C7D2;"><strong>Tài khoản PEC</strong></td><td style="padding: 6px; border: 1px solid #C0C7D2;">${activeStudent.pec ? `${activeStudent.pec.username} (${activeStudent.pec.status})` : 'Chưa cấp'}</td></tr>
            <tr><td style="padding: 6px; border: 1px solid #C0C7D2;"><strong>Giáo trình</strong></td><td style="padding: 6px; border: 1px solid #C0C7D2;">${activeClass?.textbook || ''} — ${activeStudent.textbookStatus}</td></tr>
          </table>
        </div>
      `;
    }
    window.print();
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Sub-header toolbar */}
      <div className="px-gutter-lg py-gutter-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-body-sm">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="text-light-on-surface-variant hover:text-light-primary"
          >
            Tổng quan
          </button>
          <span className="text-light-on-surface-variant">/</span>
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Thư viện Học viên ({store.students.length})
          </span>
        </nav>
        <button
          type="button"
          onClick={() => {
            setNewClassId(store.classes[0]?.id || '');
            setAddOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded bg-light-primary text-light-on-primary text-label-md hover:bg-light-primary-container"
        >
          <Icon name="person_add" className="text-[18px]" />
          <span>Thêm học viên</span>
        </button>
      </div>

      {/* Main Split: Directory Table + 360° Student Profile Panel */}
      <div className="flex-1 flex flex-col xl:flex-row min-w-0">
        {/* Left Directory Table */}
        <section className="flex-1 min-w-0 p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
          {/* Multi-condition Filter Bar */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo tên, mã HV, SĐT, EC..."
                className="w-64 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-1.5 text-body-sm"
              />
              <select
                aria-label="Lọc theo lớp"
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-1.5 text-body-sm"
              >
                <option value="ALL">Tất cả lớp ({store.classes.length})</option>
                {store.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Lọc theo trạng thái"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'ENROLLED' | 'ALL' | StudentStatus);
                  setPage(1);
                }}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-1.5 text-body-sm"
              >
                <option value="ENROLLED">Đang ghi danh ({counts.enrolled})</option>
                <option value="Đang học">Đang học</option>
                <option value="Đã dừng">Đã dừng</option>
                <option value="Học thử">Học thử</option>
                <option value="Lưu trữ">Kho lưu trữ ({counts.archived})</option>
                <option value="ALL">Tất cả ({store.students.length})</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => setOnlyAbsentAlert((v) => !v)}
                className={`px-gutter-sm py-1 rounded-full text-label-sm whitespace-nowrap transition-colors ${
                  onlyAbsentAlert
                    ? 'bg-light-error text-light-on-error'
                    : 'bg-light-error-container text-light-on-error-container'
                }`}
              >
                Cảnh báo chuyên cần ({counts.absentCount})
              </button>
              <button
                type="button"
                onClick={() => setOnlyMissingPec((v) => !v)}
                className={`px-gutter-sm py-1 rounded-full text-label-sm whitespace-nowrap transition-colors ${
                  onlyMissingPec
                    ? 'bg-warning text-on-warning'
                    : 'bg-warning-container text-on-warning-container'
                }`}
              >
                Chưa có PEC ({counts.missingPec})
              </button>
              <button
                type="button"
                onClick={() => setOnlyDuplicate((v) => !v)}
                className={`px-gutter-sm py-1 rounded-full text-label-sm whitespace-nowrap transition-colors ${
                  onlyDuplicate
                    ? 'bg-light-primary text-light-on-primary'
                    : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                Trùng mã ({counts.duplicate})
              </button>
            </div>
          </div>

          {/* Sticky Table */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden">
            <div className="overflow-x-auto max-h-[68vh] overflow-y-auto">
              <table className="w-full border-collapse text-left">
                <thead className="bg-light-surface-container-low dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant sticky top-0 z-10">
                  <tr>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                      Mã HV
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                      Học viên
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                      Lớp
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                      PEC
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant text-right">
                      Chuyên cần
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {pagedStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-gutter-md py-8 text-center text-body-md text-light-on-surface-variant"
                      >
                        Không có học viên nào khớp điều kiện lọc.
                      </td>
                    </tr>
                  ) : (
                    pagedStudents.map((stu) => {
                      const cls = store.classes.find((c) => c.id === stu.classId);
                      const stats = computeStudentAttendance(store, stu);
                      const selected = activeStudent?.id === stu.id;
                      const pendingLogs = store.careLogs.filter(
                        (l) => l.studentId === stu.id && l.status !== 'Hoàn tất'
                      ).length;

                      return (
                        <tr
                          key={stu.id}
                          aria-selected={selected}
                          onClick={() => setSelectedStudentId(stu.id)}
                          className={`cursor-pointer transition-colors ${
                            selected
                              ? 'bg-light-secondary-container/30 dark:bg-dark-secondary-container/30'
                              : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                          }`}
                        >
                          <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {stu.code}
                            {health.duplicateCodeGroups[stu.code] && (
                              <span className="ml-1 text-[10px] text-warning font-sans font-semibold">
                                (trùng)
                              </span>
                            )}
                          </td>
                          <td className="px-gutter-md py-gutter-sm">
                            <div className="flex items-center gap-gutter-sm">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (stu.photoUrl) {
                                    openPreview({
                                      src: stu.photoUrl,
                                      caption: `${stu.fullName} · ${stu.archivePath || `img/${stu.code}.jpg`}`,
                                    });
                                  } else {
                                    setSelectedStudentId(stu.id);
                                    showToast(`Học viên ${stu.code} chưa có ảnh. Hãy nhấn "Đổi ảnh".`);
                                  }
                                }}
                                className="w-9 h-9 rounded-full overflow-hidden border border-light-outline-variant shrink-0 hover:ring-2 hover:ring-light-primary"
                                title="Xem ảnh trong cửa sổ nhỏ"
                              >
                                <Avatar
                                  src={stu.photoUrl}
                                  name={stu.fullName}
                                  className="w-full h-full rounded-full"
                                />
                              </button>
                              <div className="min-w-0">
                                <p className="text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                                  {stu.fullName}{' '}
                                  {stu.englishName ? `(${stu.englishName})` : ''}
                                </p>
                                {pendingLogs > 0 ? (
                                  <p className="text-body-sm text-light-error dark:text-dark-error">
                                    {pendingLogs} ghi chú cần follow-up
                                  </p>
                                ) : stu.parentName ? (
                                  <p className="text-body-sm text-light-on-surface-variant truncate">
                                    PH: {stu.parentName} · {stu.parentPhone}
                                  </p>
                                ) : (
                                  <p className="text-body-sm text-light-on-surface-variant">
                                    EC: {stu.ec} · {stu.dob}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-gutter-md py-gutter-sm text-body-sm font-medium whitespace-nowrap">
                            {cls?.name || '—'}
                          </td>
                          <td className="px-gutter-md py-gutter-sm">
                            {stu.pec ? (
                              <span className="px-2 py-0.5 rounded bg-success-container text-on-success-container text-label-sm whitespace-nowrap">
                                Đã cấp
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-warning-container text-on-warning-container text-label-sm whitespace-nowrap">
                                Chưa cấp
                              </span>
                            )}
                          </td>
                          <td
                            className={`px-gutter-md py-gutter-sm text-right font-mono text-label-md tabular-nums ${
                              stats.pct < 80
                                ? 'text-light-error dark:text-dark-error'
                                : stats.pct >= 95
                                ? 'text-on-success-container dark:text-emerald-400'
                                : 'text-light-on-surface dark:text-dark-on-surface'
                            }`}
                          >
                            {stats.pct}%
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {filteredStudents.length > PAGE_SIZE && (
              <div className="px-gutter-md py-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-between gap-2 text-body-sm">
                <span className="text-light-on-surface-variant tabular-nums">
                  Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredStudents.length)} / {filteredStudents.length} học viên
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-40 text-label-sm hover:bg-light-surface-container"
                  >
                    Trước
                  </button>
                  <span className="font-mono text-mono-sm px-2 tabular-nums">
                    {safePage}/{totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-40 text-label-sm hover:bg-light-surface-container"
                  >
                    Sau
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right 360° Student Profile Panel */}
        {activeStudent && (
          <aside
            aria-label="Hồ sơ học viên 360°"
            className="w-full xl:w-[420px] shrink-0 bg-light-surface-container-lowest dark:bg-dark-surface-container border-t xl:border-t-0 xl:border-l border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-start justify-between gap-gutter-sm pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex items-start gap-gutter-sm min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (activeStudent.photoUrl) {
                      openPreview({
                        src: activeStudent.photoUrl,
                        caption: `${activeStudent.fullName} · ${activeStudent.archivePath || `img/${activeStudent.code}.jpg`}`,
                      });
                    }
                  }}
                  className="relative w-14 h-14 rounded-md overflow-hidden border border-light-outline-variant shrink-0 hover:ring-2 hover:ring-light-primary"
                  title="Phóng to ảnh học viên"
                >
                  <Avatar
                    src={activeStudent.photoUrl}
                    name={activeStudent.fullName}
                    className="w-full h-full rounded-md"
                  />
                </button>
                <div className="min-w-0">
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                    HỒ SƠ 360° · {activeStudent.code}
                  </span>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {activeStudent.fullName}
                  </h2>
                  <p className="text-body-sm text-light-on-surface-variant">
                    {activeStudent.englishName || '—'} · {activeStudent.gender} ·{' '}
                    {activeStudent.dob} · {activeStudent.status}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handlePrintProfile}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-sm hover:bg-light-surface-container-low shrink-0"
                title="In phiếu qua #print-root"
              >
                <Icon name="print" className="text-[16px]" />
                <span>In hồ sơ</span>
              </button>
            </div>

            {/* 360° Tabs */}
            <div className="flex flex-wrap gap-1 border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
              {(
                [
                  { id: 'overview', label: 'Tổng quan' },
                  { id: 'attendance', label: `Chuyên cần (${activeStats.pct}%)` },
                  { id: 'care', label: `Tương tác (${activeCareLogs.length})` },
                  { id: 'curriculum', label: 'Giáo trình' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setProfileTab(tab.id)}
                  className={`px-2.5 py-1 rounded font-medium text-label-sm transition-colors ${
                    profileTab === tab.id
                      ? 'bg-light-primary/15 text-light-primary dark:text-dark-primary'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface-variant'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {profileTab === 'overview' && (
              <>
                {/* Student Photo & Local Archive (img/) */}
                <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Ảnh học viên &amp; Archive cục bộ
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-mono text-[11px]">
                      {activeStudent.archivePath || `img/${activeStudent.code}.jpg`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => {
                        if (activeStudent.photoUrl) {
                          openPreview({
                            src: activeStudent.photoUrl,
                            caption: `${activeStudent.fullName} · ${activeStudent.archivePath || `img/${activeStudent.code}.jpg`}`,
                          });
                        } else {
                          showToast('Chưa có ảnh — hãy nhấn "Đổi ảnh" để tải ảnh học viên.');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-light-primary text-light-on-primary text-label-sm"
                    >
                      <Icon name="open_in_new" className="text-[16px]" />
                      <span>Xem cửa sổ nhỏ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-label-sm hover:bg-light-surface-container"
                    >
                      <Icon name="add_a_photo" className="text-[16px]" />
                      <span>Đổi ảnh</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveToImgFolder}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-label-sm hover:bg-light-surface-container"
                    >
                      <Icon name="folder_zip" className="text-[16px]" />
                      <span>Lưu vào img/</span>
                    </button>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handlePhotoUpload}
                    />
                  </div>
                </div>

                {/* Linked PEC Card */}
                <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Tài khoản PEC (Liên kết 1–1)
                    </span>
                    {activeStudent.pec ? (
                      <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container text-label-sm">
                        {activeStudent.pec.status}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => provisionPec(activeStudent.id)}
                        className="px-2 py-0.5 rounded bg-light-primary text-light-on-primary text-label-sm"
                      >
                        + Cấp PEC ngay
                      </button>
                    )}
                  </div>
                  {activeStudent.pec ? (
                    <div className="grid grid-cols-2 gap-gutter-sm mt-1">
                      <div>
                        <p className="text-body-sm text-light-on-surface-variant">Username</p>
                        <p className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                          {activeStudent.pec.username}
                        </p>
                      </div>
                      <div>
                        <p className="text-body-sm text-light-on-surface-variant">Mật khẩu</p>
                        <p className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                          {activeStudent.pec.password}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-body-sm text-light-on-surface-variant mt-1">
                      Học viên chưa được cấp tài khoản PEC.
                    </p>
                  )}
                </div>

                {/* Class & Transfer History */}
                <div className="flex flex-col gap-gutter-xs">
                  <p className="text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Lớp hiện tại &amp; Lộ trình
                  </p>
                  <div className="p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
                    <div>
                      <p className="text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                        {activeClass?.name || activeStudent.lastClassName || '—'}
                      </p>
                      <p className="text-body-sm text-light-on-surface-variant">
                        Từ {activeStudent.enrolledAt || '—'}
                        {activeStudent.previousClass
                          ? ` · Trước đó: ${activeStudent.previousClass}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const other = store.classes.find((c) => c.id !== activeStudent.classId);
                        setTargetClassId(other?.id || '');
                        setTransferOpen(true);
                      }}
                      className="text-label-sm text-light-primary dark:text-dark-primary hover:underline shrink-0"
                    >
                      Chuyển lớp
                    </button>
                  </div>
                  {activeStudent.transferHistory.length > 0 && (
                    <div className="space-y-1 pt-1">
                      {activeStudent.transferHistory.slice(0, 3).map((tr, idx) => (
                        <p key={idx} className="text-[12px] text-light-on-surface-variant font-mono">
                          {tr.date}: {tr.fromClass} → {tr.toClass}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Summary */}
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <div className="p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant">
                    <p className="text-body-sm text-light-on-surface-variant">Chuyên cần</p>
                    <p className="font-headline text-title-lg text-on-success-container dark:text-emerald-400 tabular-nums">
                      {activeStats.present} / {activeStats.total} buổi
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant">
                      {activeStats.unexcusedCount} vắng không phép
                    </p>
                  </div>
                  <div className="p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant">
                    <p className="text-body-sm text-light-on-surface-variant">
                      Giáo trình {activeClass?.textbook || ''}
                    </p>
                    <p className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface mt-0.5">
                      {activeStudent.textbookStatus}
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant">
                      {activeStudent.textbookTerm}
                    </p>
                  </div>
                </div>

                {/* Quick Status Switch */}
                <div className="pt-gutter-xs flex items-center justify-between gap-2 text-body-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <span className="text-light-on-surface-variant">Trạng thái học tập:</span>
                  <select
                    value={activeStudent.status}
                    onChange={(e) => {
                      const next = e.target.value as StudentStatus;
                      updateStudent(activeStudent.id, {
                        status: next,
                        stoppedAt: next === 'Đã dừng' ? '29/12/2026' : undefined,
                        statusNote:
                          next === 'Đã dừng' ? 'Đã dừng (29/12/2026)' : undefined,
                      });
                      showToast(`Đã cập nhật trạng thái: ${next}`);
                    }}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2.5 py-1 text-label-sm"
                  >
                    <option value="Đang học">Đang học</option>
                    <option value="Học thử">Học thử</option>
                    <option value="Đã dừng">Đã dừng</option>
                    <option value="Lưu trữ">Lưu trữ</option>
                  </select>
                </div>
              </>
            )}

            {profileTab === 'attendance' && (
              <div className="flex flex-col gap-gutter-sm">
                <p className="text-body-sm text-light-on-surface-variant">
                  Tổng số buổi có mặt: <strong>{activeStats.present}</strong> /{' '}
                  <strong>{activeStats.total}</strong> ({activeStats.pct}%). Ngày nghỉ lễ đã được tự động loại khỏi mẫu số.
                </p>
                {activeStats.consecutiveAbsences >= 2 && (
                  <div className="p-gutter-sm rounded bg-light-error-container text-light-on-error-container text-body-sm font-medium">
                    Cảnh báo: Nghỉ không phép {activeStats.consecutiveAbsences} buổi liên tiếp!
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => navigate('attendance')}
                  className="px-gutter-md py-2 rounded border border-light-outline-variant text-label-sm hover:bg-light-surface-container-low"
                >
                  Mở Bảng điểm danh chi tiết
                </button>
              </div>
            )}

            {profileTab === 'care' && (
              <div className="flex flex-col gap-gutter-sm">
                {activeCareLogs.length === 0 ? (
                  <p className="text-body-sm text-light-on-surface-variant py-4 text-center">
                    Chưa có ghi nhận tương tác nào cho học viên này.
                  </p>
                ) : (
                  activeCareLogs.map((log) => {
                    const tagMeta = getRemarkTagMeta(log.remarkTag);
                    return (
                      <div
                        key={log.id}
                        className="p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant"
                      >
                        <div className="flex items-center justify-between gap-2 text-label-sm mb-1">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] ${tagMeta.badgeClass}`}>
                            {tagMeta.label}
                          </span>
                          <span className="text-light-on-surface-variant">{log.status}</span>
                        </div>
                        <p className="text-body-sm text-light-on-surface dark:text-dark-on-surface whitespace-pre-line">
                          {log.content}
                        </p>
                        <p className="text-[11px] font-mono text-light-on-surface-variant mt-1">
                          {log.sessionLabel || log.date} · {log.author}
                        </p>
                      </div>
                    );
                  })
                )}
                <button
                  type="button"
                  onClick={() => navigate('attendance', 'care-log')}
                  className="text-label-sm text-light-primary hover:underline text-left"
                >
                  + Thêm ghi nhận ở Nhật ký Tương tác
                </button>
              </div>
            )}

            {profileTab === 'curriculum' && (
              <div className="flex flex-col gap-gutter-sm">
                <p className="text-body-md font-medium">
                  {activeClass?.textbook || 'Giáo trình'} ({activeClass?.currentUnit || ''})
                </p>
                <label className="flex flex-col gap-1">
                  <span className="text-label-sm text-light-on-surface-variant">
                    Cập nhật trạng thái phát sách
                  </span>
                  <select
                    value={activeStudent.textbookStatus}
                    onChange={(e) => {
                      updateStudent(activeStudent.id, {
                        textbookStatus: e.target.value as TextbookStatus,
                      });
                      showToast('Đã cập nhật trạng thái giáo trình.');
                    }}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2 text-body-sm"
                  >
                    <option value="Đã phát & thu phí">Đã phát &amp; thu phí</option>
                    <option value="Đã phát (chưa thu)">Đã phát (chưa thu)</option>
                    <option value="Đã đóng (chưa phát)">Đã đóng (chưa phát)</option>
                    <option value="Đã có sách">Đã có sách</option>
                    <option value="Chưa phát">Chưa phát</option>
                  </select>
                </label>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Add Student Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newName.trim()) return;
              const created = addStudent({
                code: newCode.trim() || `26_${Math.floor(100000 + Math.random() * 899999)}`,
                fullName: newName.trim(),
                englishName: newEng.trim(),
                gender: 'Nam',
                dob: '12/05/2016',
                classId: newClassId || store.classes[0].id,
                ec: newEc.trim() || 'Mai',
                parentName: newParent.trim(),
                parentPhone: newPhone.trim(),
                status: 'Đang học',
                enrolledAt: '29/12/2026',
                textbookStatus: 'Chưa phát',
                textbookTerm: 'Kỳ 12/2026',
                pec: null,
                basePresent: 0,
                baseTotal: 0,
              });
              setSelectedStudentId(created.id);
              setNewName('');
              setNewEng('');
              setNewCode('');
              setNewParent('');
              setNewPhone('');
              setAddOpen(false);
            }}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg w-full max-w-lg shadow-xl flex flex-col gap-gutter-sm"
          >
            <h2 className="font-headline text-headline-md mb-1">Thêm học viên mới</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Họ tên</span>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Tên tiếng Anh</span>
                <input
                  value={newEng}
                  onChange={(e) => setNewEng(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Mã HV</span>
                <input
                  placeholder="Tự sinh nếu để trống"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm font-mono"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Lớp học</span>
                <select
                  value={newClassId}
                  onChange={(e) => setNewClassId(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2 text-body-sm"
                >
                  {store.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Phụ huynh</span>
                <input
                  value={newParent}
                  onChange={(e) => setNewParent(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">SĐT Phụ huynh</span>
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm font-mono"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">EC</span>
                <input
                  value={newEc}
                  onChange={(e) => setNewEc(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
              >
                Thêm học viên
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Single Student Transfer Modal */}
      {transferOpen && activeStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (targetClassId) {
                transferStudents([activeStudent.id], targetClassId);
              }
              setTransferOpen(false);
            }}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg w-full max-w-md shadow-xl flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md">
              Chuyển lớp cho {activeStudent.fullName}
            </h2>
            <select
              value={targetClassId}
              onChange={(e) => setTargetClassId(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2 text-body-sm"
            >
              {store.classes
                .filter((c) => c.id !== activeStudent.classId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.scheduleLabel})
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
              >
                Xác nhận
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
