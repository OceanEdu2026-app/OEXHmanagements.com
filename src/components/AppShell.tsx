import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useOcean } from '../context/OceanContext';
import { OCEAN_LOGO_URL } from '../data/seed';
import { AppPage } from '../types/ocean';
import {
  computeClassAttendanceMarked,
  computeHealthAudit,
  computeStudentAttendance,
  formatTime12h,
  removeVietnameseTones,
} from '../utils/oceanMath';
import { BrandLogo } from './BrandLogo';
import { Icon } from './Icon';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const {
    store,
    session,
    activePage,
    activeAnchor,
    syncState,
    githubSyncState,
    githubSyncMessage,
    hasUnsavedGithubChanges,
    githubConfiguredForPush,
    pushToGitHub,
    sidebarCollapsed,
    setSidebarCollapsed,
    setSettingsOpen,
    setClockOpen,
    setNoticeOpen,
    navigate,
    openStudent360,
    setSelectedClassId,
    logout,
  } = useOcean();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [clockShort, setClockShort] = useState(() => formatTime12h(new Date(), false));
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockShort(formatTime12h(new Date(), false));
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  // Global Ctrl+K / Cmd+K quick search shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setSearchQuery('');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const health = useMemo(() => computeHealthAudit(store), [store]);

  const alertStudentCount = useMemo(
    () =>
      store.students.filter(
        (s) => s.status !== 'Đã dừng' && computeStudentAttendance(store, s).alertAbsent
      ).length,
    [store]
  );

  // Today's unmarked classes count
  const unmarkedTodayCount = useMemo(() => {
    const todayClasses = store.classes.filter((c) => c.weekdays.includes(2)); // Tuesday 29/12
    return todayClasses.filter((c) => {
      const m = computeClassAttendanceMarked(store, c.id, store.settings.todayIso);
      return m.marked === 0;
    }).length;
  }, [store]);

  const hasAlerts =
    alertStudentCount > 0 ||
    store.careLogs.some((l) => l.status !== 'Hoàn tất') ||
    health.missingPecCount > 0;

  const searchResults = useMemo(() => {
    const q = removeVietnameseTones(searchQuery.trim());
    if (!q) return { classes: [], students: [] };
    const matchedClasses = store.classes
      .filter(
        (c) =>
          removeVietnameseTones(c.name).includes(q) ||
          removeVietnameseTones(c.code).includes(q) ||
          removeVietnameseTones(c.teacher).includes(q)
      )
      .slice(0, 4);
    const matchedStudents = store.students
      .filter(
        (s) =>
          removeVietnameseTones(s.fullName).includes(q) ||
          removeVietnameseTones(s.englishName).includes(q) ||
          removeVietnameseTones(s.code).includes(q) ||
          removeVietnameseTones(s.parentPhone).includes(q) ||
          (s.pec && removeVietnameseTones(s.pec.username).includes(q))
      )
      .slice(0, 6);
    return { classes: matchedClasses, students: matchedStudents };
  }, [searchQuery, store.classes, store.students]);

  const navItems: Array<{
    key: string;
    label: string;
    icon: string;
    page: AppPage;
    anchor?: string;
    badge?: number;
    badgeTone?: 'neutral' | 'error' | 'warning';
    dividerAfter?: boolean;
  }> = [
    { key: 'dashboard', label: 'Tổng quan', icon: 'dashboard', page: 'dashboard' },
    {
      key: 'classes',
      label: 'Lớp học',
      icon: 'school',
      page: 'classes',
      badge: store.classes.length,
      badgeTone: 'neutral',
    },
    {
      key: 'students',
      label: 'Thư viện học viên',
      icon: 'groups',
      page: 'students',
      badge: alertStudentCount || undefined,
      badgeTone: 'error',
    },
    {
      key: 'attendance',
      label: 'Chuyên cần & Điểm danh',
      icon: 'fact_check',
      page: 'attendance',
      badge: unmarkedTodayCount || undefined,
      badgeTone: 'warning',
    },
    {
      key: 'care-log',
      label: 'Tương tác',
      icon: 'forum',
      page: 'attendance',
      anchor: 'care-log',
    },
    {
      key: 'curriculum',
      label: 'Giáo trình',
      icon: 'menu_book',
      page: 'schedule',
      anchor: 'curriculum',
    },
    {
      key: 'pec',
      label: 'Tài khoản PEC',
      icon: 'key',
      page: 'schedule',
      anchor: 'pec',
      badge: health.missingPecCount || undefined,
      badgeTone: 'warning',
    },
    {
      key: 'schedule',
      label: 'Lịch lớp & Nghỉ lễ',
      icon: 'calendar_month',
      page: 'schedule',
      dividerAfter: true,
    },
    {
      key: 'data',
      label: 'Quản lý Data & Xuất/Nhập',
      icon: 'database',
      page: 'data',
    },
  ];

  const isNavItemActive = (item: (typeof navItems)[number]) => {
    if (item.anchor) {
      return activePage === item.page && activeAnchor === item.anchor;
    }
    if (item.page === 'attendance' && activeAnchor === 'care-log') return false;
    if (item.page === 'schedule' && (activeAnchor === 'pec' || activeAnchor === 'curriculum')) {
      return false;
    }
    return activePage === item.page;
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col justify-between h-full">
      <div>
        {/* Brand Header */}
        <div className="h-[60px] px-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <BrandLogo className="w-8 h-8" />
            {(!sidebarCollapsed || isMobile) && (
              <div className="min-w-0">
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface leading-tight truncate">
                  Ocean EDU
                </p>
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-tight truncate">
                  Admin ver {store.appVersion}
                </p>
              </div>
            )}
          </div>
          {!isMobile ? (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={sidebarCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
              className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
            >
              <Icon name="dock_to_left" className="text-[18px]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Đóng menu"
              className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-light-surface-container-low"
            >
              <Icon name="close" className="text-[18px]" />
            </button>
          )}
        </div>

        {/* Nav Items */}
        <nav aria-label="Điều hướng chính" className="p-gutter-sm flex flex-col gap-1">
          {navItems.map((item) => {
            const active = isNavItemActive(item);
            const badgeCls =
              item.badgeTone === 'error'
                ? 'bg-light-error text-light-on-error'
                : item.badgeTone === 'warning'
                ? 'bg-warning-container text-on-warning-container'
                : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant';
            return (
              <React.Fragment key={item.key}>
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  title={sidebarCollapsed && !isMobile ? item.label : undefined}
                  onClick={() => {
                    navigate(item.page, item.anchor);
                    if (isMobile) setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-gutter-sm px-gutter-sm py-2 rounded font-label transition-colors duration-state-change text-left ${
                    active
                      ? 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-gutter-sm min-w-0">
                    <Icon name={item.icon} className="text-[20px] shrink-0" />
                    {(!sidebarCollapsed || isMobile) && (
                      <span className="text-label-lg truncate">{item.label}</span>
                    )}
                  </span>
                  {(!sidebarCollapsed || isMobile) && item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full font-mono text-mono-sm tabular-nums shrink-0 ${badgeCls}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
                {item.dividerAfter && (
                  <div className="my-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant" />
                )}
              </React.Fragment>
            );
          })}

          <button
            type="button"
            title={sidebarCollapsed && !isMobile ? 'Cài đặt & Admin' : undefined}
            onClick={() => {
              setSettingsOpen(true);
              if (isMobile) setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-between gap-gutter-sm px-gutter-sm py-2 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface font-label transition-colors duration-state-change text-left"
          >
            <span className="flex items-center gap-gutter-sm min-w-0">
              <Icon name="settings" className="text-[20px] shrink-0" />
              {(!sidebarCollapsed || isMobile) && (
                <span className="text-label-lg truncate">Cài đặt &amp; Admin</span>
              )}
            </span>
          </button>
        </nav>
      </div>

      {/* Admin Identity Footer */}
      <div className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <div className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md shrink-0">
            {session?.initials || 'QĐ'}
          </div>
          {(!sidebarCollapsed || isMobile) && (
            <div className="min-w-0">
              <p className="text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                {session?.displayName || 'Admin Quang Đức'}
              </p>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono truncate">
                {session?.username || '25040392'}
              </p>
            </div>
          )}
        </div>
        {(!sidebarCollapsed || isMobile) && (
          <button
            type="button"
            onClick={logout}
            aria-label="Đăng xuất"
            title="Đăng xuất"
            className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error shrink-0"
          >
            <Icon name="logout" className="text-[18px]" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Subtle Ocean Wave Accent Strip */}
      <div
        className="decor pointer-events-none fixed inset-x-0 top-0 h-1 bg-light-primary-container z-40"
        aria-hidden="true"
      />

      {/* Print Root Hook */}
      <div id="print-root" className="hidden" />

      {/* Desktop Primary Sidebar */}
      <aside
        id="primary-sidebar"
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant transition-all duration-150 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[256px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/45"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-[264px] h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Topbar */}
        <header className="h-[60px] sticky top-0 z-20 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu điều hướng"
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant"
            >
              <Icon name="menu" className="text-[20px]" />
            </button>
            <h1 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
              {store.settings.title}
            </h1>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            {/* Global Quick Search */}
            <div className="relative hidden md:block w-64">
              <Icon
                name="search"
                className="text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm học viên, lớp, mã PEC (Ctrl+K)..."
                className="w-full pl-9 pr-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute right-0 top-full mt-1.5 w-80 bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md shadow-xl z-40 overflow-hidden">
                  {searchResults.classes.length === 0 && searchResults.students.length === 0 ? (
                    <p className="p-3 text-body-sm text-light-on-surface-variant">
                      Không tìm thấy kết quả phù hợp.
                    </p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                      {searchResults.classes.map((cls) => (
                        <button
                          key={cls.id}
                          type="button"
                          onMouseDown={() => {
                            setSelectedClassId(cls.id);
                            navigate('classes');
                            setSearchQuery('');
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-body-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                              {cls.name}
                            </p>
                            <p className="text-[11px] text-light-on-surface-variant truncate">
                              {cls.teacher} · {cls.scheduleLabel}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-light-surface-container dark:bg-dark-surface-container-high shrink-0">
                            Lớp
                          </span>
                        </button>
                      ))}
                      {searchResults.students.map((stu) => (
                        <button
                          key={stu.id}
                          type="button"
                          onMouseDown={() => {
                            openStudent360(stu.id);
                            setSearchQuery('');
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-body-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                              {stu.fullName} {stu.englishName ? `(${stu.englishName})` : ''}
                            </p>
                            <p className="text-[11px] font-mono text-light-on-surface-variant truncate">
                              {stu.code} {stu.pec ? `· ${stu.pec.username}` : ''}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container shrink-0">
                            HV
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* #syncbox GitHub & local sync indicator */}
            <button
              id="syncbox"
              type="button"
              disabled={githubSyncState === 'pushing' || githubSyncState === 'pulling'}
              title={
                githubSyncMessage ||
                (hasUnsavedGithubChanges && githubConfiguredForPush
                  ? 'Nhấn để đẩy dữ liệu thay đổi lên GitHub ngay'
                  : 'Mở cấu hình lưu & đồng bộ dữ liệu GitHub')
              }
              onClick={() => {
                if (hasUnsavedGithubChanges && githubConfiguredForPush && githubSyncState !== 'conflict') {
                  void pushToGitHub();
                } else {
                  navigate('data', 'github-sync');
                }
              }}
              className={`hidden sm:inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-full text-label-sm whitespace-nowrap transition-colors ${
                githubSyncState === 'error' || githubSyncState === 'conflict'
                  ? 'bg-light-error-container text-light-on-error-container'
                  : githubSyncState === 'pushing' || githubSyncState === 'pulling'
                  ? 'bg-light-secondary-container text-light-on-secondary-container'
                  : hasUnsavedGithubChanges
                  ? 'bg-warning-container text-on-warning-container hover:opacity-90'
                  : 'bg-success-container text-on-success-container hover:opacity-90'
              }`}
            >
              {githubSyncState === 'pushing' || githubSyncState === 'pulling' ? (
                <Icon name="sync" className="text-[14px] animate-spin" />
              ) : githubSyncState === 'error' || githubSyncState === 'conflict' ? (
                <Icon name="cloud_off" className="text-[14px]" />
              ) : hasUnsavedGithubChanges ? (
                <Icon name="cloud_upload" className="text-[14px]" />
              ) : (
                <img
                  src={OCEAN_LOGO_URL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 rounded-full"
                />
              )}
              <span id="sync-label">
                {githubSyncState === 'pushing'
                  ? 'Đang lưu GitHub...'
                  : githubSyncState === 'pulling'
                  ? 'Đang tải GitHub...'
                  : githubSyncState === 'conflict'
                  ? 'Xung đột GitHub'
                  : githubSyncState === 'error'
                  ? 'Lỗi đồng bộ'
                  : hasUnsavedGithubChanges
                  ? githubConfiguredForPush
                    ? 'Lưu lên GitHub'
                    : 'Chưa lưu GitHub'
                  : syncState === 'saving'
                  ? 'Đang lưu...'
                  : 'Đã đồng bộ'}
              </span>
            </button>

            {/* 12h Clock Trigger */}
            <button
              type="button"
              onClick={() => setClockOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-gutter-sm py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high font-mono text-mono-sm tabular-nums whitespace-nowrap"
            >
              <Icon name="schedule" className="text-[16px] text-light-primary dark:text-dark-primary" />
              <span>{clockShort}</span>
            </button>

            {/* Noticebox Trigger */}
            <button
              type="button"
              onClick={() => setNoticeOpen(true)}
              aria-label="Thông báo data"
              className="relative w-9 h-9 inline-flex items-center justify-center rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
            >
              <Icon name="notifications" className="text-[18px]" />
              {hasAlerts && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-light-error" />
              )}
            </button>

            {/* Settings Trigger */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Cài đặt giao diện"
              className="w-9 h-9 inline-flex items-center justify-center rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
            >
              <Icon name="palette" className="text-[18px]" />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 flex flex-col">{children}</main>
      </div>
    </div>
  );
};
