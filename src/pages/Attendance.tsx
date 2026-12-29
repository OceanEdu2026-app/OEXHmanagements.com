import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { useOcean } from '../context/OceanContext';
import { AttendanceCode, CareRank, CareStatus, RemarkTag } from '../types/ocean';
import {
  computeStudentAttendance,
  formatDateShort,
  getAttendanceCodeClasses,
  getRemarkTagMeta,
  isHolidayDate,
  removeVietnameseTones,
} from '../utils/oceanMath';

const STATUS_OPTIONS: Array<{ value: AttendanceCode; label: string }> = [
  { value: 'P', label: 'P · Có mặt' },
  { value: 'L', label: 'L · Đi muộn' },
  { value: 'E', label: 'E · Có phép' },
  { value: 'A', label: 'A · Không phép' },
  { value: 'M', label: 'M · Học bù' },
];

export const Attendance: React.FC = () => {
  const {
    store,
    selectedClassId,
    setSelectedClassId,
    activeAnchor,
    clearAnchor,
    setAttendance,
    setAttendanceNote,
    markAllPresent,
    addSessionDate,
    addCareLog,
    updateCareLogStatus,
    openPreview,
    openStudent360,
  } = useOcean();

  // Default to XH_KIDS7_2B when navigating directly via Attendance screen
  const [classId, setClassId] = useState<string>(() =>
    store.classes.some((c) => c.id === '9o7psxmv9ksp1a') ? '9o7psxmv9ksp1a' : selectedClassId
  );

  const [newDateModal, setNewDateModal] = useState(false);
  const [newSessionIso, setNewSessionIso] = useState('2026-12-31');

  const [careModalOpen, setCareModalOpen] = useState(false);
  const [careStudentId, setCareStudentId] = useState('');
  const [careRank, setCareRank] = useState<CareRank>('B');
  const [careStatus, setCareStatus] = useState<CareStatus>('Chưa xử lý');
  const [careTag, setCareTag] = useState<RemarkTag>('issue');
  const [careUrgent, setCareUrgent] = useState(false);
  const [careContent, setCareContent] = useState('');
  const [careEvidence, setCareEvidence] = useState<string | undefined>(undefined);
  const evidenceInputRef = useRef<HTMLInputElement>(null);

  // Filters for 120+ real remarks
  const [remarkSearch, setRemarkSearch] = useState('');
  const [remarkTagFilter, setRemarkTagFilter] = useState<'ALL' | RemarkTag>('ALL');
  const [remarkScopeClass, setRemarkScopeClass] = useState<'all' | 'current'>('all');
  const [remarkLimit, setRemarkLimit] = useState(20);

  const careSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (activeAnchor === 'care-log') {
      careSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      clearAnchor();
    }
  }, [activeAnchor, clearAnchor]);

  const activeClass = store.classes.find((c) => c.id === classId) || store.classes[0];
  const classStudents = useMemo(
    () =>
      store.students.filter(
        (s) => s.classId === activeClass?.id && s.status !== 'Đã dừng' && s.status !== 'Lưu trữ'
      ),
    [store.students, activeClass?.id]
  );

  const filteredCareLogs = useMemo(() => {
    const q = removeVietnameseTones(remarkSearch.trim());
    return store.careLogs.filter((log) => {
      if (remarkScopeClass === 'current' && log.classId !== activeClass?.id) return false;
      if (remarkTagFilter !== 'ALL' && (log.remarkTag || 'uncategorized') !== remarkTagFilter)
        return false;
      if (q) {
        const stu = store.students.find((s) => s.id === log.studentId);
        const cls = store.classes.find((c) => c.id === log.classId);
        const hay = removeVietnameseTones(
          `${stu?.fullName || ''} ${stu?.code || ''} ${cls?.name || ''} ${log.content} ${log.author}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    store.careLogs,
    store.students,
    store.classes,
    remarkScopeClass,
    activeClass?.id,
    remarkTagFilter,
    remarkSearch,
  ]);

  const sessionDates = useMemo(() => {
    const existing = store.sessionDates[activeClass?.id || ''] || [
      store.settings.todayIso,
    ];
    return [...existing].sort();
  }, [store.sessionDates, activeClass?.id, store.settings.todayIso]);

  const todayColIso = sessionDates[sessionDates.length - 1] || store.settings.todayIso;
  const historyDates = sessionDates.slice(0, -1);

  const handleEvidenceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') setCareEvidence(ev.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAddCareSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!careContent.trim() || !activeClass) return;
    const targetStu = careStudentId || classStudents[0]?.id || store.students[0]?.id;
    addCareLog({
      studentId: targetStu,
      classId: activeClass.id,
      rank: careRank,
      status: careStatus,
      remarkTag: careTag,
      urgent: careUrgent,
      content: careContent.trim(),
      evidenceUrl: careEvidence,
    });
    setCareContent('');
    setCareUrgent(false);
    setCareEvidence(undefined);
    setCareModalOpen(false);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Sub-header Toolbar */}
      <div className="px-gutter-lg py-gutter-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-md flex-wrap">
          <h1 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Chuyên cần, Điểm danh &amp; Nhật ký Tương tác
          </h1>
          <select
            aria-label="Chọn lớp điểm danh"
            value={activeClass?.id || ''}
            onChange={(e) => {
              setClassId(e.target.value);
              setSelectedClassId(e.target.value);
            }}
            className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-1 text-body-sm font-medium"
          >
            {store.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.scheduleLabel})
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setNewDateModal(true)}
            className="inline-flex items-center gap-1 px-gutter-sm py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low"
          >
            <Icon name="event" className="text-[18px]" />
            <span>Thêm buổi</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeClass) markAllPresent(activeClass.id, todayColIso);
            }}
            className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded bg-light-primary text-light-on-primary text-label-md hover:bg-light-primary-container"
          >
            <Icon name="done_all" className="text-[18px]" />
            <span>Có mặt tất cả</span>
          </button>
        </div>
      </div>

      <div className="flex-1 p-gutter-md lg:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        {/* Attendance Matrix Card */}
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden">
          <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Bảng điểm danh theo buổi — {activeClass?.name}
              </h2>
              <p className="text-body-sm text-light-on-surface-variant">
                Ngày nghỉ lễ được tự động bỏ qua khỏi mẫu số %. Mọi thay đổi tự động cập nhật sang Hồ sơ &amp; Thư viện.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-xs text-label-sm">
              <span className="px-2 py-0.5 rounded bg-success-container text-on-success-container">
                P: Có mặt
              </span>
              <span className="px-2 py-0.5 rounded bg-warning-container text-on-warning-container">
                L: Đi muộn
              </span>
              <span className="px-2 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container">
                E: Có phép
              </span>
              <span className="px-2 py-0.5 rounded bg-light-error-container text-light-on-error-container">
                A: Không phép
              </span>
              <span className="px-2 py-0.5 rounded bg-light-surface-container text-light-on-surface">
                M: Học bù
              </span>
            </div>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="bg-light-surface-container-low dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                    Học viên
                  </th>
                  {historyDates.map((d) => {
                    const hol = isHolidayDate(store.holidays, d);
                    return (
                      <th
                        key={d}
                        className="px-gutter-sm py-gutter-sm text-label-md text-light-on-surface-variant text-center font-mono whitespace-nowrap"
                      >
                        {formatDateShort(d)}
                        {hol && (
                          <span className="block text-[10px] text-light-error font-sans">
                            Nghỉ lễ
                          </span>
                        )}
                      </th>
                    );
                  })}
                  <th className="px-gutter-sm py-gutter-sm text-label-md text-light-primary dark:text-dark-primary text-center font-mono whitespace-nowrap">
                    {formatDateShort(todayColIso)} (Hôm nay)
                  </th>
                  <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                    Ghi chú nhanh tại ô
                  </th>
                  <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant text-right">
                    Tỷ lệ %
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {classStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={historyDates.length + 4}
                      className="px-gutter-md py-8 text-center text-body-md text-light-on-surface-variant"
                    >
                      Lớp này chưa có học viên đang học.
                    </td>
                  </tr>
                ) : (
                  classStudents.map((stu) => {
                    const stats = computeStudentAttendance(store, stu);
                    const todayKey = `${activeClass.id}__${todayColIso}`;
                    const todayRec = store.attendance[todayKey]?.[stu.id];
                    const currentCode: AttendanceCode = todayRec?.status || 'P';
                    const isAlert = stats.consecutiveAbsences >= 2;

                    return (
                      <tr
                        key={stu.id}
                        className={`${
                          isAlert
                            ? 'bg-light-error-container/15 dark:bg-dark-error-container/20'
                            : ''
                        } hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors`}
                      >
                        <td className="px-gutter-md py-gutter-sm">
                          <button
                            type="button"
                            onClick={() => openStudent360(stu.id)}
                            className="font-medium text-light-on-surface dark:text-dark-on-surface hover:text-light-primary text-left"
                          >
                            {stu.fullName} {stu.englishName ? `(${stu.englishName})` : ''}
                          </button>
                          {isAlert && (
                            <span className="block w-fit mt-0.5 px-1.5 py-0.5 rounded bg-light-error-container text-light-on-error-container text-label-sm">
                              Nghỉ {stats.consecutiveAbsences} buổi liên tiếp
                            </span>
                          )}
                        </td>
                        {historyDates.map((d) => {
                          const code = store.attendance[`${activeClass.id}__${d}`]?.[stu.id]?.status;
                          return (
                            <td key={d} className="px-gutter-sm py-gutter-sm text-center">
                              {code ? (
                                <button
                                  type="button"
                                  title="Nhấn để chuyển trạng thái"
                                  onClick={() => {
                                    const order: AttendanceCode[] = ['P', 'L', 'E', 'A', 'M'];
                                    const next = order[(order.indexOf(code) + 1) % order.length];
                                    setAttendance(activeClass.id, d, stu.id, next);
                                  }}
                                  className={`px-2 py-0.5 rounded font-mono text-mono-sm ${getAttendanceCodeClasses(
                                    code
                                  )}`}
                                >
                                  {code}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setAttendance(activeClass.id, d, stu.id, 'P')}
                                  className="text-xs text-light-on-surface-variant hover:text-light-primary"
                                >
                                  +
                                </button>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-gutter-sm py-gutter-sm text-center">
                          <select
                            aria-label={`Điểm danh ${stu.fullName}`}
                            value={currentCode}
                            onChange={(e) =>
                              setAttendance(
                                activeClass.id,
                                todayColIso,
                                stu.id,
                                e.target.value as AttendanceCode
                              )
                            }
                            className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-label-sm py-1 px-2"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <input
                            type="text"
                            placeholder="Thêm ghi chú..."
                            value={todayRec?.note || ''}
                            onChange={(e) =>
                              setAttendanceNote(
                                activeClass.id,
                                todayColIso,
                                stu.id,
                                e.target.value
                              )
                            }
                            className="w-full min-w-[180px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-2 py-1 text-body-sm"
                          />
                        </td>
                        <td
                          className={`px-gutter-md py-gutter-sm text-right font-mono text-label-md tabular-nums ${
                            stats.pct < 80
                              ? 'text-light-error dark:text-dark-error'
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
        </section>

        {/* Engagement & Care Log (#care-log) */}
        <section
          id="care-log"
          ref={careSectionRef}
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Nhật ký Tương tác &amp; Nhận xét học viên ({filteredCareLogs.length}/{store.careLogs.length})
              </h2>
              <p className="text-body-sm text-light-on-surface-variant">
                Ghi nhận nhận xét theo buổi, phân loại nhãn thực tế và đính kèm ảnh bài làm qua{' '}
                <code className="font-mono text-mono-sm">#previewbox</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCareStudentId(classStudents[0]?.id || store.students[0]?.id || '');
                setCareModalOpen(true);
              }}
              className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md hover:bg-light-primary-container"
            >
              + Ghi nhận tương tác
            </button>
          </div>

          {/* Filter Toolbar for Real Remarks */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <input
                type="search"
                value={remarkSearch}
                onChange={(e) => {
                  setRemarkSearch(e.target.value);
                  setRemarkLimit(20);
                }}
                placeholder="Tìm tên HV, lớp, nội dung nhận xét..."
                className="w-60 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-1.5 text-body-sm"
              />
              <button
                type="button"
                onClick={() => {
                  setRemarkScopeClass((v) => (v === 'all' ? 'current' : 'all'));
                  setRemarkLimit(20);
                }}
                className={`px-2.5 py-1.5 rounded text-label-sm border transition-colors ${
                  remarkScopeClass === 'current'
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant'
                }`}
              >
                {remarkScopeClass === 'current' ? `Chỉ lớp ${activeClass?.name}` : 'Tất cả lớp'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'Tất cả' },
                  { id: 'issue', label: 'Vấn đề' },
                  { id: 'redo', label: 'Làm lại' },
                  { id: 'incomplete', label: 'Chưa xong' },
                  { id: 'finished', label: 'Hoàn thành' },
                  { id: 'test', label: 'Kiểm tra' },
                  { id: 'absent', label: 'Nghỉ/Vắng' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setRemarkTagFilter(chip.id);
                    setRemarkLimit(20);
                  }}
                  className={`px-2.5 py-1 rounded-full text-label-sm whitespace-nowrap transition-colors ${
                    remarkTagFilter === chip.id
                      ? 'bg-light-primary text-light-on-primary'
                      : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {filteredCareLogs.length === 0 ? (
            <p className="text-body-md text-light-on-surface-variant py-6 text-center">
              Không tìm thấy nhận xét nào phù hợp bộ lọc.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {filteredCareLogs.slice(0, remarkLimit).map((log) => {
                  const stu = store.students.find((s) => s.id === log.studentId);
                  const cls = store.classes.find((c) => c.id === log.classId);
                  const tagMeta = getRemarkTagMeta(log.remarkTag);
                  const statusCls =
                    log.status === 'Hoàn tất'
                      ? 'bg-success-container text-on-success-container'
                      : log.status === 'Đang theo dõi'
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-light-error-container text-light-on-error-container';

                  return (
                    <article
                      key={log.id}
                      className="p-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => stu && openStudent360(stu.id)}
                          className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate hover:text-light-primary text-left"
                        >
                          {stu?.fullName || 'Học viên'} · {cls?.name || stu?.lastClassName || ''}
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {log.remarkTag && (
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${tagMeta.badgeClass}`}>
                              {tagMeta.label}
                            </span>
                          )}
                          <button
                            type="button"
                            title="Nhấn để đổi trạng thái"
                            onClick={() => {
                              const order: CareStatus[] = ['Chưa xử lý', 'Đang theo dõi', 'Hoàn tất'];
                              const next = order[(order.indexOf(log.status) + 1) % order.length];
                              updateCareLogStatus(log.id, next);
                            }}
                            className={`px-2 py-0.5 rounded-full text-label-sm whitespace-nowrap ${statusCls}`}
                          >
                            {log.status}
                          </button>
                        </div>
                      </div>
                      <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-pre-line">
                        {log.content}
                      </p>
                      <div className="flex items-center justify-between pt-2 mt-auto border-t border-light-outline-variant dark:border-dark-outline-variant text-body-sm">
                        <span className="text-light-on-surface-variant text-[12px]">
                          {log.sessionLabel || log.date} · {log.author}
                        </span>
                        {log.evidenceUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              openPreview({
                                src: log.evidenceUrl!,
                                caption: `Ảnh minh chứng — ${stu?.fullName || ''}`,
                              })
                            }
                            className="text-light-primary dark:text-dark-primary font-medium hover:underline shrink-0"
                          >
                            Xem ảnh minh chứng
                          </button>
                        ) : (
                          <span className="text-on-success-container dark:text-emerald-400 font-medium text-[12px] shrink-0">
                            {log.status === 'Hoàn tất' ? 'Đã phản hồi PH' : 'Cần theo dõi'}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
              {filteredCareLogs.length > remarkLimit && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setRemarkLimit((n) => n + 20)}
                    className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low"
                  >
                    Xem thêm ({filteredCareLogs.length - remarkLimit} nhận xét còn lại)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Add Session Date Modal */}
      {newDateModal && activeClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addSessionDate(activeClass.id, newSessionIso);
              setNewDateModal(false);
            }}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant rounded-lg p-gutter-lg w-full max-w-sm shadow-xl flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md">Thêm buổi điểm danh mới</h2>
            <label className="flex flex-col gap-1">
              <span className="text-label-sm">Chọn ngày học</span>
              <input
                type="date"
                required
                value={newSessionIso}
                onChange={(e) => setNewSessionIso(e.target.value)}
                className="rounded border border-light-outline-variant bg-transparent px-3 py-2 font-mono"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewDateModal(false)}
                className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
              >
                Thêm cột buổi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Care Log Modal */}
      {careModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleAddCareSubmit}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant rounded-lg p-gutter-lg w-full max-w-lg shadow-xl flex flex-col gap-gutter-sm"
          >
            <h2 className="font-headline text-headline-md mb-1">Ghi nhận tương tác mới</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Học viên</span>
                <select
                  value={careStudentId}
                  onChange={(e) => setCareStudentId(e.target.value)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2 text-body-sm"
                >
                  {store.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Đánh giá tương tác</span>
                <select
                  value={careRank}
                  onChange={(e) => setCareRank(e.target.value as CareRank)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2 text-body-sm"
                >
                  {(['S', 'A', 'B', 'C', 'D', 'F'] as CareRank[]).map((r) => (
                    <option key={r} value={r}>
                      Rank {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  value={careTag}
                  onChange={(e) => setCareTag(e.target.value as RemarkTag)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2.5 py-1.5 text-body-sm"
                >
                  <option value="issue">Nhãn: Vấn đề / Lưu ý</option>
                  <option value="redo">Nhãn: Cần làm lại</option>
                  <option value="incomplete">Nhãn: Chưa hoàn thành</option>
                  <option value="finished">Nhãn: Hoàn thành</option>
                  <option value="test">Nhãn: Kiểm tra</option>
                  <option value="absent">Nhãn: Nghỉ / Vắng</option>
                </select>
                <select
                  value={careStatus}
                  onChange={(e) => setCareStatus(e.target.value as CareStatus)}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-2.5 py-1.5 text-body-sm"
                >
                  <option value="Chưa xử lý">Chưa xử lý</option>
                  <option value="Đang theo dõi">Đang theo dõi</option>
                  <option value="Hoàn tất">Hoàn tất</option>
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-body-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={careUrgent}
                  onChange={(e) => setCareUrgent(e.target.checked)}
                  className="rounded border-light-outline text-light-primary"
                />
                <span>Ưu tiên (Urgent)</span>
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-label-sm">Nội dung trao đổi / nhận xét</span>
              <textarea
                required
                rows={3}
                value={careContent}
                onChange={(e) => setCareContent(e.target.value)}
                placeholder="Ghi nhận tình hình học tập hoặc nhắc nhở cần trao đổi PH..."
                className="rounded border border-light-outline-variant bg-transparent px-3 py-2 text-body-sm"
              />
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => evidenceInputRef.current?.click()}
                className="px-3 py-1.5 rounded border border-light-outline-variant text-label-sm hover:bg-light-surface-container-low inline-flex items-center gap-1"
              >
                <Icon name="attach_file" className="text-[16px]" />
                <span>{careEvidence ? 'Đã đính kèm ảnh' : 'Đính kèm ảnh minh chứng'}</span>
              </button>
              <input
                ref={evidenceInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleEvidenceFile}
              />
            </div>
            <div className="flex justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => setCareModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
              >
                Lưu tương tác
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
