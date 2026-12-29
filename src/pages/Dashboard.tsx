import React, { useMemo } from 'react';
import { Icon } from '../components/Icon';
import { useOcean } from '../context/OceanContext';
import {
  computeAverageAttendance,
  computeClassAttendanceMarked,
  computeHealthAudit,
  computeStudentAttendance,
  downloadTextFile,
  getRemarkTagMeta,
} from '../utils/oceanMath';

export const Dashboard: React.FC = () => {
  const { store, navigate, setSelectedClassId, openStudent360, showToast } = useOcean();

  const metrics = useMemo(() => {
    const kindyCount = store.classes.filter((c) => c.track === 'KINDY').length;
    const kidsCount = store.classes.filter((c) => c.track === 'KIDS').length;
    const teensCount = store.classes.filter((c) => c.track === 'TEENS').length;
    const ieltsCount = store.classes.filter((c) => c.track === 'IELTS').length;

    const enrolledStudents = store.students.filter((s) => s.status !== 'Lưu trữ');
    const activeStudents = enrolledStudents.filter((s) => s.status !== 'Đã dừng');
    const archivedCount = store.students.length - enrolledStudents.length;
    const absentAlerts = activeStudents.filter(
      (s) => computeStudentAttendance(store, s).alertAbsent
    );
    const avgAttendance = computeAverageAttendance(store);
    const excludedHolidays = store.holidays.filter((h) => h.skipDenominator).length;

    const health = computeHealthAudit(store);
    const pecPct =
      activeStudents.length > 0
        ? (
            ((activeStudents.length - health.missingPecCount) / activeStudents.length) *
            100
          ).toFixed(1)
        : '100.0';

    return {
      kindyCount,
      kidsCount,
      teensCount,
      ieltsCount,
      activeCount: activeStudents.length,
      archivedCount,
      absentAlertCount: absentAlerts.length,
      avgAttendance,
      excludedHolidays,
      pecPct,
      pecValid: health.pecValid,
      missingPecCount: health.missingPecCount,
    };
  }, [store]);

  // Tuesday (weekday === 2) classes for 29/12/2026
  const todayClasses = useMemo(
    () =>
      store.classes
        .filter((c) => c.weekdays.includes(2))
        .sort((a, b) => a.timeRange.localeCompare(b.timeRange)),
    [store.classes]
  );

  // Follow-up list derived from real store state (prioritize urgent/issue logs)
  const openCareLogs = useMemo(
    () =>
      store.careLogs
        .filter((l) => l.status !== 'Hoàn tất')
        .sort((a, b) => Number(Boolean(b.urgent)) - Number(Boolean(a.urgent))),
    [store.careLogs]
  );
  const stoppedStudents = useMemo(
    () => store.students.filter((s) => s.status === 'Đã dừng'),
    [store.students]
  );
  const missingPecStudents = useMemo(
    () =>
      store.students.filter(
        (s) => s.status !== 'Đã dừng' && s.status !== 'Lưu trữ' && !s.pec
      ),
    [store.students]
  );

  const followUpCount =
    openCareLogs.length + stoppedStudents.length + (missingPecStudents.length > 0 ? 1 : 0);

  const handleExportSnapshot = () => {
    const filename = `oceanEdu-v1-snapshot-rev${store.rev}.json`;
    downloadTextFile(filename, JSON.stringify(store, null, 2));
    showToast(`Đã xuất ${filename}`);
  };

  return (
    <div className="flex-1 p-gutter-md lg:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Tổng quan vận hành trung tâm
          </h2>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Một nguồn dữ liệu duy nhất (<code className="font-mono text-mono-sm">oceanEdu.v1</code>) — mọi cập nhật tự động đồng bộ giữa Lớp, Học viên, Điểm danh, PEC và Lịch học.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('attendance')}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high whitespace-nowrap"
          >
            <Icon name="fact_check" className="text-[18px]" />
            <span>Điểm danh hôm nay</span>
          </button>
          <button
            type="button"
            onClick={handleExportSnapshot}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container whitespace-nowrap"
          >
            <Icon name="download" className="text-[18px]" />
            <span>Xuất Snapshot JSON</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Lớp đang hoạt động
            </span>
            <Icon name="school" className="text-[20px] text-light-primary dark:text-dark-primary" />
          </div>
          <p className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {store.classes.length}
          </p>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Kindy ({metrics.kindyCount}) · Kids ({metrics.kidsCount}) · Teens ({metrics.teensCount}) · IELTS ({metrics.ieltsCount})
          </p>
        </article>

        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Học viên Active
            </span>
            <Icon name="groups" className="text-[20px] text-light-primary dark:text-dark-primary" />
          </div>
          <p className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {metrics.activeCount}
          </p>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {metrics.absentAlertCount} cảnh báo · {metrics.archivedCount} hồ sơ lưu trữ
          </p>
        </article>

        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Chuyên cần trung bình
            </span>
            <Icon name="verified" className="text-[20px] text-on-success-container dark:text-emerald-400" />
          </div>
          <p className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {metrics.avgAttendance}
          </p>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Đã loại trừ {metrics.excludedHolidays} ngày nghỉ lễ khỏi mẫu số
          </p>
        </article>

        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Tài khoản PEC
            </span>
            <Icon name="key" className="text-[20px] text-warning dark:text-amber-400" />
          </div>
          <p className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {metrics.pecValid} / {metrics.activeCount}
          </p>
          <p className="text-body-sm text-warning dark:text-amber-400 font-medium text-balance">
            {metrics.pecPct}% đã cấp · {metrics.missingPecCount} HV chưa cấp PEC
          </p>
        </article>
      </section>

      {/* Two-Column Operational Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        {/* Left 7 Cols: Today's Classes & Attendance Status */}
        <div className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden">
          <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
            <div>
              <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Lịch dạy hôm nay (Thứ Ba, 29/12)
              </h3>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tự động sinh từ Lịch lớp &amp; kiểm tra trùng ngày nghỉ lễ
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('schedule')}
              className="text-label-md text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
            >
              Xem lịch tuần
            </button>
          </header>

          <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {todayClasses.map((cls) => {
              const mark = computeClassAttendanceMarked(
                store,
                cls.id,
                store.settings.todayIso
              );
              const studentCount = store.students.filter(
                (s) => s.classId === cls.id && s.status !== 'Đã dừng' && s.status !== 'Lưu trữ'
              ).length;

              return (
                <div
                  key={cls.id}
                  className="px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
                >
                  <div className="flex items-center gap-gutter-md min-w-0">
                    <span className="font-mono text-mono-sm px-2 py-1 rounded bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface tabular-nums whitespace-nowrap shrink-0">
                      {cls.timeRange}
                    </span>
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {cls.name}
                      </p>
                      <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {cls.teacher} · TA {cls.ta} · {studentCount} HV
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-gutter-sm shrink-0">
                    {mark.marked > 0 ? (
                      <>
                        <span className="px-gutter-sm py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-label-sm whitespace-nowrap">
                          Đã điểm danh {mark.marked}/{mark.total}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClassId(cls.id);
                            navigate('attendance');
                          }}
                          className="px-gutter-sm py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface text-label-md hover:bg-light-surface-container whitespace-nowrap"
                        >
                          Xem
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="px-gutter-sm py-0.5 rounded-full bg-warning-container text-on-warning-container text-label-sm whitespace-nowrap">
                          Chưa điểm danh
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClassId(cls.id);
                            navigate('attendance');
                          }}
                          className="px-gutter-sm py-1 rounded bg-light-primary text-light-on-primary text-label-md hover:bg-light-primary-container whitespace-nowrap"
                        >
                          Điểm danh
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClassId(cls.id);
                        navigate('classes');
                      }}
                      className="px-gutter-sm py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface text-label-md hover:bg-light-surface-container whitespace-nowrap"
                    >
                      Mở lớp
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: Follow-up & Single Source Alerts */}
        <div className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden flex flex-col">
          <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
            <div>
              <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Việc cần xử lý (Follow-up)
              </h3>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Đồng bộ từ Tương tác, Chuyên cần &amp; PEC
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container text-label-sm whitespace-nowrap">
              {followUpCount} mục
            </span>
          </header>

          <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant flex-1">
            {openCareLogs.slice(0, 6).map((log) => {
              const stu = store.students.find((s) => s.id === log.studentId);
              const cls = store.classes.find((c) => c.id === log.classId);
              const tagMeta = getRemarkTagMeta(log.remarkTag);
              return (
                <div
                  key={log.id}
                  className="px-gutter-lg py-gutter-sm flex items-start justify-between gap-gutter-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => (stu ? openStudent360(stu.id) : navigate('attendance', 'care-log'))}
                    className="text-left min-w-0"
                  >
                    <p className="text-body-md font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                      {stu?.fullName || 'Học viên'} ({cls?.name || ''})
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2 whitespace-pre-line">
                      {log.content}
                    </p>
                  </button>
                  <span
                    className={`px-2 py-0.5 rounded text-label-sm shrink-0 whitespace-nowrap ${
                      log.remarkTag
                        ? tagMeta.badgeClass
                        : log.urgent
                        ? 'bg-light-error-container text-light-on-error-container'
                        : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {log.remarkTag ? tagMeta.label : log.urgent ? 'Urgent' : log.status}
                  </span>
                </div>
              );
            })}
            {openCareLogs.length > 6 && (
              <div className="px-gutter-lg py-2 bg-light-surface-container-low/50 dark:bg-dark-surface-container-low flex items-center justify-between text-body-sm">
                <span className="text-light-on-surface-variant">
                  Còn {openCareLogs.length - 6} nhận xét đang theo dõi khác
                </span>
                <button
                  type="button"
                  onClick={() => navigate('attendance', 'care-log')}
                  className="text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                >
                  Xem toàn bộ →
                </button>
              </div>
            )}

            {stoppedStudents.slice(0, 2).map((stu) => {
              const cls = store.classes.find((c) => c.id === stu.classId);
              return (
                <div
                  key={stu.id}
                  className="px-gutter-lg py-gutter-sm flex items-start justify-between gap-gutter-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => openStudent360(stu.id)}
                    className="text-left min-w-0"
                  >
                    <p className="text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                      {stu.fullName} ({cls?.name || ''})
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {stu.statusNote || 'Đã dừng học · Cần xác nhận hoàn phí & đóng PEC'}
                    </p>
                  </button>
                  <span className="px-2 py-0.5 rounded bg-warning-container text-on-warning-container text-label-sm shrink-0 whitespace-nowrap">
                    Đang theo dõi
                  </span>
                </div>
              );
            })}

            {missingPecStudents.length > 0 && (
              <div className="px-gutter-lg py-gutter-sm flex items-start justify-between gap-gutter-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors">
                <div>
                  <p className="text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                    {missingPecStudents.length} học viên chưa cấp tài khoản PEC
                  </p>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Cần cấp tài khoản PEC &amp; hoàn tất phát sách giáo trình
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('schedule', 'pec')}
                  className="text-label-md text-light-primary dark:text-dark-primary hover:underline shrink-0 whitespace-nowrap"
                >
                  Cấp PEC
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
