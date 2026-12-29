import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { useOcean } from '../context/OceanContext';
import {
  formatDateVi,
  generatePecPassword,
  generatePecUsername,
  isHolidayDate,
  removeVietnameseTones,
} from '../utils/oceanMath';

type CalView = 'day' | 'week' | 'month';
type PecFilter = 'all' | 'missing' | 'active';

const WEEK_DAYS = [
  { iso: '2026-12-28', label: 'Thứ Hai · 28/12', weekday: 1 },
  { iso: '2026-12-29', label: 'Thứ Ba · 29/12', weekday: 2 },
  { iso: '2026-12-30', label: 'Thứ Tư · 30/12', weekday: 3 },
  { iso: '2026-12-31', label: 'Thứ Năm · 31/12', weekday: 4 },
  { iso: '2027-01-01', label: 'Thứ Sáu · 01/01', weekday: 5 },
  { iso: '2027-01-02', label: 'Thứ Bảy · 02/01', weekday: 6 },
  { iso: '2027-01-03', label: 'Chủ Nhật · 03/01', weekday: 0 },
];

export const ScheduleAndPEC: React.FC = () => {
  const {
    store,
    activeAnchor,
    clearAnchor,
    addHoliday,
    deleteHoliday,
    toggleHolidaySkip,
    provisionPec,
    provisionPecBulk,
    showToast,
  } = useOcean();

  const [calView, setCalView] = useState<CalView>('week');
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [holName, setHolName] = useState('');
  const [holDate, setHolDate] = useState('2027-02-05');
  const [holRecurring, setHolRecurring] = useState(true);
  const [holSkip, setHolSkip] = useState(true);

  const [pecFilter, setPecFilter] = useState<PecFilter>('all');
  const [pecSearch, setPecSearch] = useState('');
  const [pecPage, setPecPage] = useState(1);
  const PEC_PAGE_SIZE = 25;
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [pecModalStuId, setPecModalStuId] = useState<string | null>(null);
  const [pecUserInput, setPecUserInput] = useState('');
  const [pecPassInput, setPecPassInput] = useState('');

  const pecRef = useRef<HTMLElement>(null);
  const curRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (activeAnchor === 'pec') {
      pecRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      clearAnchor();
    } else if (activeAnchor === 'curriculum') {
      curRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      clearAnchor();
    }
  }, [activeAnchor, clearAnchor]);

  const enrolledStudents = useMemo(
    () => store.students.filter((s) => s.status !== 'Lưu trữ'),
    [store.students]
  );

  const missingPecStudents = useMemo(
    () => enrolledStudents.filter((s) => s.status !== 'Đã dừng' && !s.pec),
    [enrolledStudents]
  );

  const activePecStudents = useMemo(
    () => enrolledStudents.filter((s) => s.pec !== null),
    [enrolledStudents]
  );

  const visiblePecStudents = useMemo(() => {
    const base =
      pecFilter === 'missing'
        ? missingPecStudents
        : pecFilter === 'active'
        ? activePecStudents
        : [...enrolledStudents].sort((a, b) => Number(Boolean(b.pec)) - Number(Boolean(a.pec)));
    const q = removeVietnameseTones(pecSearch.trim());
    if (!q) return base;
    return base.filter((s) => {
      const cls = store.classes.find((c) => c.id === s.classId);
      const hay = removeVietnameseTones(
        `${s.fullName} ${s.code} ${cls?.name || ''} ${s.pec?.username || ''}`
      );
      return hay.includes(q);
    });
  }, [pecFilter, pecSearch, missingPecStudents, activePecStudents, enrolledStudents, store.classes]);

  const pecTotalPages = Math.max(1, Math.ceil(visiblePecStudents.length / PEC_PAGE_SIZE));
  const safePecPage = Math.min(pecPage, pecTotalPages);
  const pagedPecStudents = useMemo(
    () =>
      visiblePecStudents.slice(
        (safePecPage - 1) * PEC_PAGE_SIZE,
        safePecPage * PEC_PAGE_SIZE
      ),
    [visiblePecStudents, safePecPage]
  );

  const displayedDays = useMemo(() => {
    if (calView === 'day') return WEEK_DAYS.filter((d) => d.iso === '2026-12-29');
    if (calView === 'week') return WEEK_DAYS;
    return WEEK_DAYS;
  }, [calView]);

  const openProvisionModal = (studentId: string) => {
    const stu = store.students.find((s) => s.id === studentId);
    if (!stu) return;
    const cls = store.classes.find((c) => c.id === stu.classId);
    setPecModalStuId(studentId);
    setPecUserInput(generatePecUsername(stu.fullName, cls));
    setPecPassInput(generatePecPassword());
  };

  const handleCopyPec = async (stuId: string, username: string, password: string) => {
    setRevealedIds((prev) => ({ ...prev, [stuId]: true }));
    try {
      await navigator.clipboard.writeText(`${username} / ${password}`);
      showToast(`Đã hiện & copy: ${username}`);
    } catch {
      showToast(`Tài khoản PEC: ${username} / ${password}`);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <div className="px-gutter-lg py-gutter-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-md">
        <h1 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Lịch lớp, Set-up Nghỉ lễ, Giáo trình &amp; Tài khoản PEC
        </h1>
      </div>

      <div className="flex-1 p-gutter-md lg:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        {/* Calendar & Holiday Configurator Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          {/* Weekly Calendar (7 cols) */}
          <div className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Lịch lớp tuần (28/12/2026 – 03/01/2027)
                </h2>
                <p className="text-body-sm text-light-on-surface-variant">
                  Tự động cảnh báo trùng GV/phòng &amp; đánh dấu ngày nghỉ lễ
                </p>
              </div>
              <div className="inline-flex rounded border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden text-label-sm">
                {(
                  [
                    { id: 'day', label: 'Ngày' },
                    { id: 'week', label: 'Tuần' },
                    { id: 'month', label: 'Tháng' },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setCalView(btn.id)}
                    className={`px-3 py-1 transition-colors ${
                      calView === btn.id
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            {calView === 'month' ? (
              <div className="grid grid-cols-7 gap-1 text-center text-[12px]">
                {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((w) => (
                  <div key={w} className="font-semibold text-light-on-surface-variant py-1">
                    {w}
                  </div>
                ))}
                {Array.from({ length: 31 }, (_, i) => {
                  const dayNum = i + 1;
                  const iso = `2026-12-${String(dayNum).padStart(2, '0')}`;
                  const hol = isHolidayDate(store.holidays, iso);
                  const isToday = iso === '2026-12-29';
                  return (
                    <div
                      key={iso}
                      className={`p-2 rounded border text-left min-h-[48px] ${
                        hol
                          ? 'border-light-error/40 bg-light-error-container/25 text-light-error'
                          : isToday
                          ? 'border-light-primary bg-light-secondary-container/40 font-bold'
                          : 'border-light-outline-variant/50 dark:border-dark-outline-variant'
                      }`}
                    >
                      <span className="font-mono tabular-nums">{dayNum}</span>
                      {hol && <span className="block text-[9px] truncate">{hol.name}</span>}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                {displayedDays.map((day) => {
                  const holiday = isHolidayDate(store.holidays, day.iso);
                  const classesOnDay = store.classes.filter((c) =>
                    c.weekdays.includes(day.weekday)
                  );
                  if (holiday) {
                    return (
                      <div
                        key={day.iso}
                        className="p-gutter-sm rounded border border-light-error/40 bg-light-error-container/20 dark:bg-dark-error-container/25"
                      >
                        <p className="text-label-md text-light-error dark:text-dark-error">
                          {day.label} ({holiday.name})
                        </p>
                        <p className="text-body-sm text-light-on-error-container dark:text-dark-on-error-container mt-1">
                          Tự động tạm hoãn {classesOnDay.length} lớp ·{' '}
                          {holiday.skipDenominator
                            ? 'Bỏ qua khỏi mẫu số % chuyên cần'
                            : 'Vẫn tính mẫu số chuyên cần'}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            showToast(
                              `Đã đề xuất xếp buổi học bù vào Chủ Nhật 03/01 cho ${classesOnDay.length} lớp.`
                            )
                          }
                          className="mt-1 text-label-sm text-light-primary dark:text-dark-primary underline"
                        >
                          Đề xuất xếp buổi học bù
                        </button>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={day.iso}
                      className="p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low"
                    >
                      <p className="text-label-md text-light-primary dark:text-dark-primary">
                        {day.label}
                      </p>
                      <div className="mt-1 space-y-0.5">
                        {classesOnDay.slice(0, 3).map((cls) => (
                          <p key={cls.id} className="text-body-sm font-medium truncate">
                            {cls.timeRange} · {cls.name} ({cls.currentUnit})
                          </p>
                        ))}
                        {classesOnDay.length > 3 && (
                          <p className="text-[11px] text-light-on-surface-variant">
                            + {classesOnDay.length - 3} lớp khác trong ngày
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Holiday Configurator (5 cols) */}
          <div className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Set-up Nghỉ lễ
              </h2>
              <button
                type="button"
                onClick={() => setHolidayModalOpen(true)}
                className="px-3 py-1 rounded bg-light-primary text-light-on-primary text-label-sm hover:bg-light-primary-container"
              >
                + Thêm ngày nghỉ
              </button>
            </div>
            <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {store.holidays.map((hol) => (
                <div
                  key={hol.id}
                  className="py-2.5 flex items-start justify-between gap-2"
                >
                  <div>
                    <p className="text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                      {hol.name}
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant">
                      {formatDateVi(hol.date)} ·{' '}
                      {hol.recurring ? 'Lặp hằng năm' : 'Một lần'} · {hol.scope}
                    </p>
                    <label className="inline-flex items-center gap-1.5 mt-1 cursor-pointer text-[12px] text-light-on-surface-variant">
                      <input
                        type="checkbox"
                        checked={hol.skipDenominator}
                        onChange={() => toggleHolidaySkip(hol.id)}
                        className="rounded border-light-outline text-light-primary"
                      />
                      <span>Bỏ qua khỏi mẫu số % chuyên cần</span>
                    </label>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded text-label-sm ${
                        hol.status === 'Đã áp dụng'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-light-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      {hol.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteHoliday(hol.id)}
                      className="text-[11px] text-light-error hover:underline"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Curriculum Section (#curriculum) */}
        <section
          id="curriculum"
          ref={curRef}
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Danh mục Giáo trình theo Hệ đào tạo
            </h2>
            <p className="text-body-sm text-light-on-surface-variant">
              Đồng bộ trực tiếp với trạng thái phát sách &amp; thu phí trong Hồ sơ Học viên.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            {store.curriculums.map((cur) => {
              const trackClassIds = new Set(
                store.classes.filter((c) => c.track === cur.track).map((c) => c.id)
              );
              const trackStudents = enrolledStudents.filter((s) =>
                trackClassIds.has(s.classId)
              );
              const issuedCount = trackStudents.filter(
                (s) => s.textbookStatus !== 'Chưa phát'
              ).length;
              return (
                <article
                  key={cur.id}
                  className="p-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                >
                  <p className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                    {cur.track} · {cur.publisher}
                  </p>
                  <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {cur.title}
                  </p>
                  <p className="text-body-sm text-light-on-surface-variant">
                    {cur.currentUnit} · {cur.feeVnd.toLocaleString('vi-VN')}đ
                  </p>
                  <p className="text-label-sm text-on-success-container dark:text-emerald-400 mt-1 tabular-nums">
                    Đã phát / có sách: {issuedCount}/{trackStudents.length} HV
                  </p>
                </article>
              );
            })}
          </div>
          {store.bookGap && Object.keys(store.bookGap).length > 0 && (
            <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <p className="text-label-sm text-light-on-surface-variant mb-2">
                Cảnh báo chênh lệch kho giáo trình (Book Gap):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(store.bookGap).map(([book, gap]) => (
                  <span
                    key={book}
                    className="px-2.5 py-1 rounded bg-light-error-container/50 text-light-on-error-container dark:bg-dark-error-container/60 dark:text-dark-on-error-container font-mono text-[12px]"
                  >
                    {book}: {gap}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* PEC Accounts Manager (#pec) */}
        <section
          id="pec"
          ref={pecRef}
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden"
        >
          <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Quản lý Tài khoản PEC (Liên kết 1–1 với Hồ sơ)
              </h2>
              <p className="text-body-sm text-light-on-surface-variant">
                Hiển thị trực tiếp trong Hồ sơ học viên &amp; lọc nhanh học viên chưa cấp PEC.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <input
                type="search"
                value={pecSearch}
                onChange={(e) => {
                  setPecSearch(e.target.value);
                  setPecPage(1);
                }}
                placeholder="Tìm HV, lớp, username PEC..."
                className="w-52 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-2.5 py-1 text-body-sm"
              />
              <button
                type="button"
                onClick={() => {
                  setPecFilter(pecFilter === 'missing' ? 'all' : 'missing');
                  setPecPage(1);
                }}
                className={`px-2.5 py-1 rounded-full text-label-sm whitespace-nowrap ${
                  pecFilter === 'missing'
                    ? 'bg-warning text-on-warning'
                    : 'bg-warning-container text-on-warning-container'
                }`}
              >
                Chưa có PEC ({missingPecStudents.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setPecFilter(pecFilter === 'active' ? 'all' : 'active');
                  setPecPage(1);
                }}
                className={`px-2.5 py-1 rounded-full text-label-sm whitespace-nowrap ${
                  pecFilter === 'active'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-secondary-container text-light-on-secondary-container'
                }`}
              >
                Đã kích hoạt ({activePecStudents.length})
              </button>
              {missingPecStudents.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    provisionPecBulk(missingPecStudents.map((s) => s.id))
                  }
                  className="ml-1 px-3 py-1 rounded bg-light-primary text-light-on-primary text-label-sm"
                >
                  Cấp hàng loạt
                </button>
              )}
            </div>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="bg-light-surface-container-low dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                    Học viên
                  </th>
                  <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                    Lớp
                  </th>
                  <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                    Username PEC
                  </th>
                  <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                    Mật khẩu
                  </th>
                  <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant">
                    Trạng thái
                  </th>
                  <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant text-right">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {pagedPecStudents.map((stu) => {
                  const cls = store.classes.find((c) => c.id === stu.classId);
                  const revealed = Boolean(revealedIds[stu.id]);
                  return (
                    <tr
                      key={stu.id}
                      className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
                    >
                      <td className="px-gutter-md py-gutter-sm font-medium">
                        {stu.fullName}{' '}
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          ({stu.code})
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-body-sm">
                        {cls?.name || '—'}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm">
                        {stu.pec ? stu.pec.username : '—'}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm">
                        {stu.pec ? (revealed ? stu.pec.password : '••••••••') : '—'}
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        {stu.pec ? (
                          <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container text-label-sm">
                            {stu.pec.status}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container text-label-sm">
                            Chưa cấp PEC
                          </span>
                        )}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right">
                        {stu.pec ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyPec(stu.id, stu.pec!.username, stu.pec!.password)
                            }
                            className="px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-sm hover:bg-light-surface-container"
                          >
                            {revealed ? 'Copy lại' : 'Hiện & Copy'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openProvisionModal(stu.id)}
                            className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary text-label-sm"
                          >
                            Cấp PEC
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {visiblePecStudents.length > PEC_PAGE_SIZE && (
            <div className="px-gutter-lg py-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-between text-body-sm">
              <span className="text-light-on-surface-variant tabular-nums">
                Hiển thị {(safePecPage - 1) * PEC_PAGE_SIZE + 1}–
                {Math.min(safePecPage * PEC_PAGE_SIZE, visiblePecStudents.length)} /{' '}
                {visiblePecStudents.length} học viên
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePecPage <= 1}
                  onClick={() => setPecPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded border border-light-outline-variant disabled:opacity-40 text-label-sm"
                >
                  Trước
                </button>
                <span className="font-mono text-mono-sm px-2 tabular-nums">
                  {safePecPage}/{pecTotalPages}
                </span>
                <button
                  type="button"
                  disabled={safePecPage >= pecTotalPages}
                  onClick={() => setPecPage((p) => Math.min(pecTotalPages, p + 1))}
                  className="px-2.5 py-1 rounded border border-light-outline-variant disabled:opacity-40 text-label-sm"
                >
                  Sau
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Add Holiday Modal */}
      {holidayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!holName.trim()) return;
              addHoliday({
                name: holName.trim(),
                date: holDate,
                recurring: holRecurring,
                scope: 'Toàn hệ thống',
                skipDenominator: holSkip,
              });
              setHolName('');
              setHolidayModalOpen(false);
            }}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant rounded-lg p-gutter-lg w-full max-w-md shadow-xl flex flex-col gap-gutter-sm"
          >
            <h2 className="font-headline text-headline-md">Thêm ngày nghỉ lễ</h2>
            <label className="flex flex-col gap-1">
              <span className="text-label-sm">Tên ngày nghỉ lễ</span>
              <input
                required
                placeholder="VD: Nghỉ Tết Nguyên đán"
                value={holName}
                onChange={(e) => setHolName(e.target.value)}
                className="rounded border border-light-outline-variant bg-transparent px-3 py-2 text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-sm">Ngày áp dụng</span>
              <input
                type="date"
                required
                value={holDate}
                onChange={(e) => setHolDate(e.target.value)}
                className="rounded border border-light-outline-variant bg-transparent px-3 py-2 text-body-sm font-mono"
              />
            </label>
            <label className="inline-flex items-center gap-2 text-body-sm cursor-pointer">
              <input
                type="checkbox"
                checked={holRecurring}
                onChange={(e) => setHolRecurring(e.target.checked)}
                className="rounded border-light-outline text-light-primary"
              />
              <span>Lặp hằng năm</span>
            </label>
            <label className="inline-flex items-center gap-2 text-body-sm cursor-pointer">
              <input
                type="checkbox"
                checked={holSkip}
                onChange={(e) => setHolSkip(e.target.checked)}
                className="rounded border-light-outline text-light-primary"
              />
              <span>Bỏ qua khỏi mẫu số % chuyên cần</span>
            </label>
            <div className="flex justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => setHolidayModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
              >
                Lưu ngày nghỉ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Provision PEC Modal */}
      {pecModalStuId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              provisionPec(pecModalStuId, pecUserInput, pecPassInput);
              setPecModalStuId(null);
            }}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant rounded-lg p-gutter-lg w-full max-w-md shadow-xl flex flex-col gap-gutter-sm"
          >
            <h2 className="font-headline text-headline-md">Cấp tài khoản PEC</h2>
            <label className="flex flex-col gap-1">
              <span className="text-label-sm">Username PEC</span>
              <input
                required
                value={pecUserInput}
                onChange={(e) => setPecUserInput(e.target.value)}
                className="rounded border border-light-outline-variant bg-transparent px-3 py-2 text-body-sm font-mono"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-sm">Mật khẩu khởi tạo</span>
              <input
                required
                value={pecPassInput}
                onChange={(e) => setPecPassInput(e.target.value)}
                className="rounded border border-light-outline-variant bg-transparent px-3 py-2 text-body-sm font-mono"
              />
            </label>
            <div className="flex justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => setPecModalStuId(null)}
                className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
              >
                Kích hoạt PEC
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
