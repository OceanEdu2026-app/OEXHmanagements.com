import React, { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { useOcean } from '../context/OceanContext';
import { TextbookStatus, TrackType } from '../types/ocean';
import {
  computeStudentAttendance,
  formatDateShort,
  getAttendanceCodeClasses,
  getRemarkTagMeta,
  getTextbookStatusClasses,
  getTrackBadgeClasses,
} from '../utils/oceanMath';

type ClassTab = 'overview' | 'roster' | 'attendance' | 'care' | 'curriculum' | 'schedule';
type RosterFilter = 'all' | 'active' | 'stopped' | 'missingPec';

export const Classes: React.FC = () => {
  const {
    store,
    selectedClassId,
    setSelectedClassId,
    navigate,
    openStudent360,
    cloneClass,
    addClass,
    addStudent,
    transferStudents,
    provisionPecBulk,
    showToast,
  } = useOcean();

  const [trackFilter, setTrackFilter] = useState<'ALL' | TrackType>('ALL');
  const [activeTab, setActiveTab] = useState<ClassTab>('roster');
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals
  const [cloneModalOpen, setCloneModalOpen] = useState(false);
  const [cloneName, setCloneName] = useState('');
  const [newClassOpen, setNewClassOpen] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassTrack, setNewClassTrack] = useState<TrackType>('KIDS');
  const [newClassTeacher, setNewClassTeacher] = useState('Mr. Leo-Ian');
  const [newClassTa, setNewClassTa] = useState('Mai Quang Đức');
  const [newClassTime, setNewClassTime] = useState('17:30–19:30');
  const [newClassBook, setNewClassBook] = useState('English Code 4');
  const [newClassRoom, setNewClassRoom] = useState('P.206');

  const [addStuOpen, setAddStuOpen] = useState(false);
  const [stuName, setStuName] = useState('');
  const [stuEng, setStuEng] = useState('');
  const [stuCode, setStuCode] = useState('');
  const [stuGender, setStuGender] = useState<'Nam' | 'Nữ'>('Nam');
  const [stuDob, setStuDob] = useState('15/06/2015');
  const [stuEc, setStuEc] = useState('Mai');
  const [stuParent, setStuParent] = useState('');
  const [stuPhone, setStuPhone] = useState('');

  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState('');

  const currentClass =
    store.classes.find((c) => c.id === selectedClassId) || store.classes[0];

  const filteredClasses = useMemo(
    () =>
      trackFilter === 'ALL'
        ? store.classes
        : store.classes.filter((c) => c.track === trackFilter),
    [store.classes, trackFilter]
  );

  const classStudents = useMemo(
    () =>
      store.students.filter(
        (s) => s.classId === currentClass?.id && s.status !== 'Lưu trữ'
      ),
    [store.students, currentClass?.id]
  );

  const rosterCounts = useMemo(
    () => ({
      all: classStudents.length,
      active: classStudents.filter((s) => s.status !== 'Đã dừng').length,
      stopped: classStudents.filter((s) => s.status === 'Đã dừng').length,
      missingPec: classStudents.filter((s) => !s.pec).length,
    }),
    [classStudents]
  );

  const visibleStudents = useMemo(() => {
    switch (rosterFilter) {
      case 'active':
        return classStudents.filter((s) => s.status !== 'Đã dừng');
      case 'stopped':
        return classStudents.filter((s) => s.status === 'Đã dừng');
      case 'missingPec':
        return classStudents.filter((s) => !s.pec);
      default:
        return classStudents;
    }
  }, [classStudents, rosterFilter]);

  const classCareLogs = useMemo(
    () => store.careLogs.filter((l) => l.classId === currentClass?.id),
    [store.careLogs, currentClass?.id]
  );

  const classSessions = store.sessionDates[currentClass?.id || ''] || [];

  const visibleSelectedIds = selectedIds.filter((id) =>
    visibleStudents.some((s) => s.id === id)
  );
  const allVisibleChecked =
    visibleStudents.length > 0 && visibleSelectedIds.length === visibleStudents.length;

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAllVisible = () => {
    if (allVisibleChecked) {
      setSelectedIds((prev) =>
        prev.filter((id) => !visibleStudents.some((s) => s.id === id))
      );
    } else {
      const merged = new Set([...selectedIds, ...visibleStudents.map((s) => s.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleAddStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuName.trim() || !currentClass) return;
    addStudent({
      code: stuCode.trim() || `26_${Math.floor(100000 + Math.random() * 899999)}`,
      fullName: stuName.trim(),
      englishName: stuEng.trim(),
      gender: stuGender,
      dob: stuDob.trim() || '01/01/2016',
      classId: currentClass.id,
      ec: stuEc.trim() || 'Mai',
      parentName: stuParent.trim(),
      parentPhone: stuPhone.trim(),
      status: 'Đang học',
      enrolledAt: '29/12/2026',
      textbookStatus: 'Chưa phát',
      textbookTerm: 'Kỳ 12/2026',
      pec: null,
      basePresent: 0,
      baseTotal: 0,
    });
    setStuName('');
    setStuEng('');
    setStuCode('');
    setStuParent('');
    setStuPhone('');
    setAddStuOpen(false);
  };

  const handleCreateClassSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    addClass({
      code: `XH-${Math.floor(275000 + Math.random() * 999)}`,
      name: newClassName.trim().toUpperCase(),
      track: newClassTrack,
      teacher: newClassTeacher.trim() || 'Mr. Leo-Ian',
      ta: newClassTa.trim() || 'Mai Quang Đức',
      scheduleLabel: `T3 & T5 (${newClassTime})`,
      weekdays: [2, 4],
      timeRange: newClassTime,
      room: newClassRoom.trim() || 'P.201',
      textbook: newClassBook.trim() || 'English Code 4',
      currentUnit: 'Unit 1',
      status: 'Đang học',
      startDate: '2026-12-29',
    });
    setNewClassName('');
    setNewClassOpen(false);
  };

  const tabs: Array<{ id: ClassTab; label: string }> = [
    { id: 'overview', label: 'Tổng quan' },
    { id: 'roster', label: `Danh sách học viên (${classStudents.length})` },
    { id: 'attendance', label: 'Điểm danh' },
    { id: 'care', label: `Tương tác (${classCareLogs.length})` },
    { id: 'curriculum', label: `Giáo trình (${currentClass?.textbook || ''})` },
    { id: 'schedule', label: 'Lịch học' },
  ];

  const getTextbookBadge = (status: TextbookStatus) => getTextbookStatusClasses(status);

  if (!currentClass) return null;

  return (
    <div className="flex-1 p-gutter-md lg:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
      {/* Breadcrumb & Class Switcher Strip */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-body-sm">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary"
          >
            Tổng quan
          </button>
          <span className="text-light-on-surface-variant">/</span>
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Lớp học: {currentClass.name}
          </span>
        </nav>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          {(['ALL', 'KINDY', 'KIDS', 'TEENS', 'IELTS'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTrackFilter(t)}
              className={`px-2.5 py-1 rounded-full text-label-sm whitespace-nowrap transition-colors ${
                trackFilter === t
                  ? 'bg-light-primary text-light-on-primary'
                  : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              {t === 'ALL' ? `Tất cả (${store.classes.length})` : t}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setNewClassOpen(true)}
            className="ml-1 inline-flex items-center gap-1 px-3 py-1 rounded border border-light-primary text-light-primary dark:text-dark-primary text-label-sm hover:bg-light-secondary-container/30 whitespace-nowrap"
          >
            <Icon name="add" className="text-[16px]" />
            <span>Tạo lớp mới</span>
          </button>
        </div>
      </div>

      {/* Horizontal Class Chips */}
      <div className="flex items-center gap-gutter-xs overflow-x-auto pb-1">
        {filteredClasses.map((cls) => {
          const active = cls.id === currentClass.id;
          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => {
                setSelectedClassId(cls.id);
                setSelectedIds([]);
              }}
              className={`px-3 py-1.5 rounded border text-label-sm whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-light-secondary-container border-light-primary text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              {cls.name}
            </button>
          );
        })}
      </div>

      {/* Class Header Summary + Primary Actions */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-start gap-gutter-md">
          <div
            className={`w-12 h-12 rounded-md flex items-center justify-center font-headline font-bold text-title-md shrink-0 ${getTrackBadgeClasses(
              currentClass.track
            )}`}
          >
            {currentClass.track}
          </div>
          <div>
            <div className="flex items-center gap-gutter-sm flex-wrap">
              <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                {currentClass.name}
              </h1>
              <span className="font-mono text-mono-sm px-2 py-0.5 rounded bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {currentClass.code}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container text-label-sm">
                {currentClass.status} · {classStudents.length} HV
              </span>
            </div>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
              GV nước ngoài: <strong className="text-light-on-surface dark:text-dark-on-surface">{currentClass.teacher}</strong> · CM/TA:{' '}
              <strong className="text-light-on-surface dark:text-dark-on-surface">{currentClass.ta}</strong> · Lịch:{' '}
              <strong className="text-light-on-surface dark:text-dark-on-surface">{currentClass.scheduleLabel}</strong> · Phòng {currentClass.room}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => {
              setCloneName(`${currentClass.name}_COPY`);
              setCloneModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-label-lg hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <Icon name="content_copy" className="text-[18px]" />
            <span>Nhân bản lớp</span>
          </button>
          <button
            type="button"
            onClick={() => setAddStuOpen(true)}
            className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-lg hover:bg-light-primary-container whitespace-nowrap"
          >
            <Icon name="person_add" className="text-[18px]" />
            <span>Thêm học viên</span>
          </button>
        </div>
      </section>

      {/* Secondary Contextual Sub-menu Tabs */}
      <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden">
        <div
          role="tablist"
          aria-label="Phân hệ chi tiết lớp"
          className="flex items-center gap-gutter-xs px-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant overflow-x-auto bg-light-surface-container-low dark:bg-dark-surface-container-low"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-gutter-md py-3 border-b-2 text-label-lg whitespace-nowrap transition-colors ${
                  active
                    ? 'border-light-primary text-light-primary dark:border-dark-primary dark:text-dark-primary'
                    : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab: Roster */}
        {activeTab === 'roster' && (
          <>
            <div className="p-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-xs">
                {(
                  [
                    { key: 'all', label: `Tất cả (${rosterCounts.all})` },
                    { key: 'active', label: `Đang học (${rosterCounts.active})` },
                    { key: 'stopped', label: `Đã dừng (${rosterCounts.stopped})` },
                    { key: 'missingPec', label: `Chưa có PEC (${rosterCounts.missingPec})` },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setRosterFilter(chip.key)}
                    className={`px-gutter-sm py-1 rounded-full text-label-sm whitespace-nowrap transition-colors ${
                      rosterFilter === chip.key
                        ? 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                        : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {visibleSelectedIds.length > 0 && (
                <div className="flex items-center gap-gutter-sm px-gutter-sm py-1 rounded bg-light-secondary-container/40 dark:bg-dark-secondary-container/40 border border-light-primary/30">
                  <span className="text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Đã chọn <strong>{visibleSelectedIds.length}</strong> học viên:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const other = store.classes.find((c) => c.id !== currentClass.id);
                      setTransferTargetId(other?.id || '');
                      setTransferModalOpen(true);
                    }}
                    className="px-2 py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-label-sm hover:bg-light-surface-container-low"
                  >
                    Chuyển lớp
                  </button>
                  <button
                    type="button"
                    onClick={() => provisionPecBulk(visibleSelectedIds)}
                    className="px-2 py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-label-sm hover:bg-light-surface-container-low"
                  >
                    Cấp PEC hàng loạt
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="bg-light-surface-container-low dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <tr>
                    <th className="w-10 px-gutter-md py-gutter-sm">
                      <input
                        type="checkbox"
                        checked={allVisibleChecked}
                        onChange={toggleAllVisible}
                        aria-label="Chọn tất cả"
                        className="rounded border-light-outline text-light-primary"
                      />
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Mã HV
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Họ tên / Tên tiếng Anh
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      EC
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Tài khoản PEC
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Giáo trình
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                      Chuyên cần
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {visibleStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-gutter-md py-8 text-center text-body-md text-light-on-surface-variant"
                      >
                        Chưa có học viên nào khớp bộ lọc trong lớp này.
                      </td>
                    </tr>
                  ) : (
                    visibleStudents.map((stu) => {
                      const stats = computeStudentAttendance(store, stu);
                      const checked = selectedIds.includes(stu.id);
                      const isStopped = stu.status === 'Đã dừng';
                      return (
                        <tr
                          key={stu.id}
                          className={`${
                            isStopped
                              ? 'bg-light-error-container/15 dark:bg-dark-error-container/20'
                              : checked
                              ? 'bg-light-secondary-container/20 dark:bg-dark-secondary-container/25'
                              : ''
                          } hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors`}
                        >
                          <td className="px-gutter-md py-gutter-sm">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleRow(stu.id)}
                              aria-label={`Chọn ${stu.fullName}`}
                              className="rounded border-light-outline text-light-primary"
                            />
                          </td>
                          <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {stu.code}
                          </td>
                          <td className="px-gutter-md py-gutter-sm">
                            <p className="text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                              {stu.fullName}{' '}
                              {stu.englishName && (
                                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant font-normal">
                                  · {stu.englishName}
                                </span>
                              )}
                            </p>
                            {isStopped ? (
                              <p className="text-body-sm text-light-error dark:text-dark-error">
                                {stu.statusNote || `Đã dừng (${stu.stoppedAt || '—'})`}
                              </p>
                            ) : (
                              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {stu.gender} · {stu.dob}
                              </p>
                            )}
                          </td>
                          <td className="px-gutter-md py-gutter-sm text-body-md">{stu.ec}</td>
                          <td className="px-gutter-md py-gutter-sm">
                            {stu.pec ? (
                              <span className="font-mono text-mono-sm px-2 py-0.5 rounded bg-success-container text-on-success-container">
                                {stu.pec.username}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container text-label-sm">
                                {isStopped ? 'Chưa cấp' : 'Chưa cấp PEC'}
                              </span>
                            )}
                          </td>
                          <td className="px-gutter-md py-gutter-sm">
                            <span
                              className={`px-2 py-0.5 rounded-full text-label-sm whitespace-nowrap ${getTextbookBadge(
                                stu.textbookStatus
                              )}`}
                            >
                              {stu.textbookStatus}
                            </span>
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
                          <td className="px-gutter-md py-gutter-sm text-right">
                            <button
                              type="button"
                              onClick={() => openStudent360(stu.id)}
                              className="px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-sm hover:bg-light-surface-container-lowest dark:hover:bg-dark-surface-container whitespace-nowrap"
                            >
                              Hồ sơ 360°
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Tab: Overview */}
        {activeTab === 'overview' && (
          <div className="p-gutter-lg grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
            <div className="p-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant">
              <p className="text-body-sm text-light-on-surface-variant">Sĩ số hiện tại</p>
              <p className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
                {rosterCounts.active} đang học
              </p>
              <p className="text-body-sm text-light-on-surface-variant mt-1">
                {rosterCounts.stopped} đã dừng · {rosterCounts.missingPec} chưa cấp PEC
              </p>
            </div>
            <div className="p-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant">
              <p className="text-body-sm text-light-on-surface-variant">Giáo trình đang dạy</p>
              <p className="font-headline text-headline-lg text-light-primary dark:text-dark-primary mt-1">
                {currentClass.textbook}
              </p>
              <p className="text-body-sm text-light-on-surface-variant mt-1">
                Tiến độ hiện tại: {currentClass.currentUnit} · Khai giảng {currentClass.startDate}
              </p>
            </div>
            <div className="p-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant">
              <p className="text-body-sm text-light-on-surface-variant">Phân công giảng dạy</p>
              <p className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface mt-1">
                {currentClass.teacher}
              </p>
              <p className="text-body-sm text-light-on-surface-variant mt-1">
                TA/CM: {currentClass.ta} · Phòng {currentClass.room}
              </p>
            </div>
          </div>
        )}

        {/* Tab: Attendance Preview */}
        {activeTab === 'attendance' && (
          <div className="p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tổng hợp các buổi điểm danh gần nhất của lớp <strong>{currentClass.name}</strong>.
              </p>
              <button
                type="button"
                onClick={() => navigate('attendance')}
                className="px-gutter-md py-1.5 rounded bg-light-primary text-light-on-primary text-label-md"
              >
                Mở bảng điểm danh đầy đủ
              </button>
            </div>
            <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low dark:bg-dark-surface-container-low">
                  <tr>
                    <th className="px-3 py-2 text-label-sm">Học viên</th>
                    {classSessions.map((d) => (
                      <th key={d} className="px-3 py-2 text-label-sm text-center font-mono">
                        {formatDateShort(d)}
                      </th>
                    ))}
                    <th className="px-3 py-2 text-label-sm text-right">Tỷ lệ %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {classStudents.map((stu) => {
                    const stats = computeStudentAttendance(store, stu);
                    return (
                      <tr key={stu.id}>
                        <td className="px-3 py-2 text-body-sm font-medium">{stu.fullName}</td>
                        {classSessions.map((d) => {
                          const code = store.attendance[`${currentClass.id}__${d}`]?.[stu.id]?.status;
                          return (
                            <td key={d} className="px-3 py-2 text-center">
                              {code ? (
                                <span
                                  className={`px-2 py-0.5 rounded font-mono text-mono-sm ${getAttendanceCodeClasses(
                                    code
                                  )}`}
                                >
                                  {code}
                                </span>
                              ) : (
                                <span className="text-light-on-surface-variant text-xs">—</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-right font-mono text-label-sm tabular-nums">
                          {stats.pct}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab: Care Logs */}
        {activeTab === 'care' && (
          <div className="p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-lg">Nhật ký tương tác lớp {currentClass.name}</h3>
              <button
                type="button"
                onClick={() => navigate('attendance', 'care-log')}
                className="text-label-md text-light-primary hover:underline"
              >
                + Ghi nhận ở trang Tương tác
              </button>
            </div>
            {classCareLogs.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant py-6 text-center">
                Chưa có nhật ký tương tác nào cho lớp này.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {classCareLogs.map((log) => {
                  const stu = store.students.find((s) => s.id === log.studentId);
                  const tagMeta = getRemarkTagMeta(log.remarkTag);
                  return (
                    <article
                      key={log.id}
                      className="p-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-md">{stu?.fullName || 'Học viên'}</span>
                        <span className={`px-2 py-0.5 rounded-full text-label-sm ${tagMeta.badgeClass}`}>
                          {tagMeta.label}
                        </span>
                      </div>
                      <p className="text-body-sm text-light-on-surface-variant whitespace-pre-line">
                        {log.content}
                      </p>
                      <p className="text-body-sm text-light-on-surface-variant mt-auto pt-1 font-mono text-[12px]">
                        {log.sessionLabel || log.date} · {log.author}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab: Curriculum */}
        {activeTab === 'curriculum' && (
          <div className="p-gutter-lg flex flex-col gap-gutter-md">
            <p className="text-body-md">
              Giáo trình chính: <strong>{currentClass.textbook}</strong> · Cấp độ:{' '}
              <strong>{currentClass.currentUnit}</strong>
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-gutter-sm">
              {(
                [
                  'Đã phát & thu phí',
                  'Đã phát (chưa thu)',
                  'Đã đóng (chưa phát)',
                  'Đã có sách',
                  'Chưa phát',
                ] as const
              ).map((status) => (
                <div
                  key={status}
                  className="p-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <p className="text-label-sm text-light-on-surface-variant">{status}</p>
                  <p className="font-display text-display-lg-mobile tabular-nums mt-1">
                    {classStudents.filter((s) => s.textbookStatus === status).length} HV
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab: Schedule */}
        {activeTab === 'schedule' && (
          <div className="p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-body-md">
                Lịch cố định: <strong>{currentClass.scheduleLabel}</strong> · Phòng{' '}
                <strong>{currentClass.room}</strong>
              </p>
              <button
                type="button"
                onClick={() => navigate('schedule')}
                className="text-label-md text-light-primary hover:underline"
              >
                Mở Lịch lớp &amp; Nghỉ lễ
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {classSessions.map((d) => (
                <span
                  key={d}
                  className="px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm"
                >
                  Buổi học {d}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Clone Class Modal */}
      {cloneModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              cloneClass(currentClass.id, cloneName);
              setCloneModalOpen(false);
            }}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg w-full max-w-md shadow-xl flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md">Nhân bản lớp {currentClass.name}</h2>
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Tên lớp mới</span>
              <input
                type="text"
                required
                value={cloneName}
                onChange={(e) => setCloneName(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 font-mono"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCloneModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
              >
                Tạo bản sao
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create New Class Modal */}
      {newClassOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCreateClassSubmit}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg w-full max-w-lg shadow-xl flex flex-col gap-gutter-sm"
          >
            <h2 className="font-headline text-headline-md mb-1">Tạo lớp học mới</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Tên lớp</span>
                <input
                  required
                  placeholder="XH_KIDS8_2A"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm font-mono"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Hệ đào tạo</span>
                <select
                  value={newClassTrack}
                  onChange={(e) => setNewClassTrack(e.target.value as TrackType)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2 text-body-sm"
                >
                  <option value="KINDY">KINDY</option>
                  <option value="KIDS">KIDS</option>
                  <option value="TEENS">TEENS</option>
                  <option value="IELTS">IELTS</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Giáo viên nước ngoài</span>
                <input
                  value={newClassTeacher}
                  onChange={(e) => setNewClassTeacher(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">CM / TA phụ trách</span>
                <input
                  value={newClassTa}
                  onChange={(e) => setNewClassTa(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Khung giờ</span>
                <input
                  value={newClassTime}
                  onChange={(e) => setNewClassTime(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm font-mono"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Phòng học</span>
                <input
                  value={newClassRoom}
                  onChange={(e) => setNewClassRoom(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-label-sm">Giáo trình</span>
              <input
                value={newClassBook}
                onChange={(e) => setNewClassBook(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
              />
            </label>
            <div className="flex justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => setNewClassOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
              >
                Lưu lớp mới
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Student Modal */}
      {addStuOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleAddStudentSubmit}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg w-full max-w-lg shadow-xl flex flex-col gap-gutter-sm"
          >
            <h2 className="font-headline text-headline-md mb-1">
              Thêm học viên vào {currentClass.name}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Họ và tên</span>
                <input
                  required
                  value={stuName}
                  onChange={(e) => setStuName(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Tên tiếng Anh</span>
                <input
                  value={stuEng}
                  onChange={(e) => setStuEng(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Mã HV (để trống tự sinh)</span>
                <input
                  placeholder="26_0199999"
                  value={stuCode}
                  onChange={(e) => setStuCode(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm font-mono"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Giới tính</span>
                <select
                  value={stuGender}
                  onChange={(e) => setStuGender(e.target.value as 'Nam' | 'Nữ')}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2 text-body-sm"
                >
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Ngày sinh</span>
                <input
                  value={stuDob}
                  onChange={(e) => setStuDob(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm font-mono"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">EC phụ trách</span>
                <input
                  value={stuEc}
                  onChange={(e) => setStuEc(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Phụ huynh</span>
                <input
                  value={stuParent}
                  onChange={(e) => setStuParent(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm">Số điện thoại PH</span>
                <input
                  value={stuPhone}
                  onChange={(e) => setStuPhone(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-body-sm font-mono"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => setAddStuOpen(false)}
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

      {/* Bulk Transfer Modal */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!transferTargetId) {
                showToast('Vui lòng chọn lớp đích.');
                return;
              }
              transferStudents(visibleSelectedIds, transferTargetId);
              setSelectedIds([]);
              setTransferModalOpen(false);
            }}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg w-full max-w-md shadow-xl flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md">
              Chuyển lớp cho {visibleSelectedIds.length} học viên
            </h2>
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Chọn lớp đích</span>
              <select
                value={transferTargetId}
                onChange={(e) => setTransferTargetId(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2 text-body-sm"
              >
                {store.classes
                  .filter((c) => c.id !== currentClass.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.scheduleLabel})
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant text-label-md"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
              >
                Xác nhận chuyển lớp
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
