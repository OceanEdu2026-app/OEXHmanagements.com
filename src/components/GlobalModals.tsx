import React, { useEffect, useState } from 'react';
import { useOcean } from '../context/OceanContext';
import { SKINS } from '../data/skins';
import { SkinGroup } from '../types/ocean';
import {
  computeHealthAudit,
  computeStudentAttendance,
  formatDateVi,
  formatTime12h,
  formatVietnameseWeekday,
} from '../utils/oceanMath';
import { Icon } from './Icon';

const SKIN_GROUPS: SkinGroup[] = [
  'Aesthetic 2000s',
  'Diversity 2010s',
  'Post-modernized 2020s',
];

export const GlobalModals: React.FC = () => {
  const {
    store,
    currentAdmin,
    settingsOpen,
    setSettingsOpen,
    clockOpen,
    setClockOpen,
    noticeOpen,
    setNoticeOpen,
    preview,
    closePreview,
    gateConfirm,
    closeGate,
    toastMessage,
    setSkin,
    updateSettingsTitle,
    toggleAutoSync,
    changeAdminPassword,
    addAdminAccount,
    openGate,
    resetToSeed,
    openStudent360,
    navigate,
  } = useOcean();

  const [titleInput, setTitleInput] = useState(store.settings.title);
  const [skinTab, setSkinTab] = useState<SkinGroup | 'ALL'>('ALL');
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passFeedback, setPassFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [newAdminCode, setNewAdminCode] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [adminFeedback, setAdminFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const [now, setNow] = useState(() => new Date());
  const [previewScale, setPreviewScale] = useState(1);

  useEffect(() => {
    setTitleInput(store.settings.title);
  }, [store.settings.title, settingsOpen]);

  useEffect(() => {
    if (!clockOpen) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [clockOpen]);

  useEffect(() => {
    if (preview) setPreviewScale(1);
  }, [preview]);

  const activeSkinId = currentAdmin?.appearance?.skin || 'default';
  const filteredSkins =
    skinTab === 'ALL' ? SKINS : SKINS.filter((s) => s.group === skinTab);

  // Real alerts for #noticebox
  const health = computeHealthAudit(store);
  const absentAlerts = store.students.filter(
    (s) =>
      s.status !== 'Đã dừng' &&
      s.status !== 'Lưu trữ' &&
      computeStudentAttendance(store, s).alertAbsent
  );
  const openCareLogs = store.careLogs
    .filter((l) => l.status !== 'Hoàn tất')
    .sort((a, b) => Number(Boolean(b.urgent)) - Number(Boolean(a.urgent)));

  return (
    <>
      {/* #settingsbox Modal */}
      {settingsOpen && (
        <div
          id="settingsbox"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/45 dark:bg-black/65 p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
        >
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg w-full max-w-4xl max-h-[88vh] overflow-y-auto p-gutter-lg shadow-xl">
            <form
              id="settings-form"
              onSubmit={(e) => {
                e.preventDefault();
                updateSettingsTitle(titleInput);
                setSettingsOpen(false);
              }}
            >
              <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant mb-gutter-md">
                <div>
                  <h2
                    id="settings-heading"
                    className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Trung tâm Giao diện &amp; Admin
                  </h2>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Skin hiện tại: <strong>{activeSkinId}</strong> · Lưu riêng theo tài khoản Admin
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  aria-label="Đóng"
                >
                  <Icon name="close" className="text-[20px]" />
                </button>
              </div>

              {/* 22 Skins Selector */}
              <div className="mb-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-gutter-sm">
                  <p className="text-label-md text-light-on-surface dark:text-dark-on-surface">
                    22 Giao diện (3 nhóm: Aesthetic 2000s · Diversity 2010s · Post-modernized 2020s)
                  </p>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['ALL', ...SKIN_GROUPS] as const).map((grp) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setSkinTab(grp)}
                        className={`px-2.5 py-1 rounded text-label-sm whitespace-nowrap transition-colors ${
                          skinTab === grp
                            ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface'
                        }`}
                      >
                        {grp === 'ALL' ? 'Tất cả (22)' : grp}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  id="skin-groups"
                  className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter-sm max-h-60 overflow-y-auto pr-1"
                >
                  {filteredSkins.map((skin) => {
                    const selected = activeSkinId === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => setSkin(skin.id)}
                        className={`text-left p-gutter-sm rounded border transition-colors ${
                          selected
                            ? 'border-2 border-light-primary dark:border-dark-primary bg-light-secondary-container/35 dark:bg-dark-secondary-container/40'
                            : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className="w-4 h-4 rounded-sm shrink-0 border border-black/10"
                            style={{ background: skin.swatch }}
                          />
                          <p className="text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {skin.name}
                          </p>
                        </div>
                        <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          data-iface="{skin.iface}" {skin.isDark ? '· Tối' : ''}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block mb-gutter-md">
                <span className="text-label-md text-light-on-surface dark:text-dark-on-surface block mb-1">
                  Tiêu đề hệ thống
                </span>
                <input
                  id="setting-title"
                  type="text"
                  maxLength={120}
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface px-3 py-2 text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>

              {/* #account-panel */}
              <div
                id="account-panel"
                className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant mb-gutter-md flex flex-col gap-gutter-md"
              >
                <div>
                  <p className="text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Quản trị tài khoản Admin (Chỉ quyền Admin)
                  </p>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Hiện có {store.accounts.length} tài khoản Admin nội bộ:{' '}
                    {store.accounts.map((a) => `${a.displayName} (${a.username})`).join(', ')}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-2">
                    <p className="text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      Đổi mật khẩu tài khoản đang đăng nhập
                    </p>
                    <input
                      type="password"
                      placeholder="Mật khẩu hiện tại"
                      value={oldPass}
                      onChange={(e) => setOldPass(e.target.value)}
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-1.5 text-body-sm text-light-on-surface dark:text-dark-on-surface"
                    />
                    <input
                      type="password"
                      placeholder="Mật khẩu mới (≥6 ký tự)"
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-1.5 text-body-sm text-light-on-surface dark:text-dark-on-surface"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const res = changeAdminPassword(oldPass, newPass);
                          setPassFeedback(res);
                          if (res.ok) {
                            setOldPass('');
                            setNewPass('');
                          }
                        }}
                        className="px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                      >
                        Cập nhật mật khẩu
                      </button>
                      {passFeedback && (
                        <span
                          className={`text-body-sm ${
                            passFeedback.ok ? 'text-on-success-container dark:text-emerald-400' : 'text-light-error dark:text-dark-error'
                          }`}
                        >
                          {passFeedback.msg}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <p className="text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      Thêm Admin nội bộ mới
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Mã Admin (VD: 25040999)"
                        value={newAdminCode}
                        onChange={(e) => setNewAdminCode(e.target.value)}
                        className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-1.5 text-body-sm font-mono text-light-on-surface dark:text-dark-on-surface"
                      />
                      <input
                        type="text"
                        placeholder="Họ tên hiển thị"
                        value={newAdminName}
                        onChange={(e) => setNewAdminName(e.target.value)}
                        className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-1.5 text-body-sm text-light-on-surface dark:text-dark-on-surface"
                      />
                    </div>
                    <input
                      type="password"
                      placeholder="Mật khẩu khởi tạo (≥6 ký tự)"
                      value={newAdminPass}
                      onChange={(e) => setNewAdminPass(e.target.value)}
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-1.5 text-body-sm text-light-on-surface dark:text-dark-on-surface"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const res = addAdminAccount(newAdminCode, newAdminName, newAdminPass);
                          setAdminFeedback(res);
                          if (res.ok) {
                            setNewAdminCode('');
                            setNewAdminName('');
                            setNewAdminPass('');
                          }
                        }}
                        className="px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                      >
                        Thêm Admin
                      </button>
                      {adminFeedback && (
                        <span
                          className={`text-body-sm ${
                            adminFeedback.ok ? 'text-on-success-container dark:text-emerald-400' : 'text-light-error dark:text-dark-error'
                          }`}
                        >
                          {adminFeedback.msg}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* #script-panel */}
              <div
                id="script-panel"
                className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant mb-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm"
              >
                <div>
                  <p className="text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Cấu hình đồng bộ &amp; Script mở rộng
                  </p>
                  <label className="inline-flex items-center gap-2 mt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={store.settings.autoSync}
                      onChange={(e) => toggleAutoSync(e.target.checked)}
                      className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                    />
                    <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Tự động lưu đồng bộ localStorage (oceanEdu.v1) sau mỗi thao tác
                    </span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    openGate({
                      title: 'Khôi phục dữ liệu mẫu ban đầu',
                      description:
                        'Toàn bộ lớp học, học viên và điểm danh hiện tại trong oceanEdu.v1 sẽ được đặt lại về dữ liệu mẫu ver 1.7.3.',
                      confirmLabel: 'Khôi phục dữ liệu mẫu',
                      danger: true,
                      onConfirm: () => resetToSeed(),
                    });
                  }}
                  className="px-3 py-1.5 rounded border border-light-error text-light-error dark:border-dark-error dark:text-dark-error text-label-sm hover:bg-light-error-container/25"
                >
                  Khôi phục dữ liệu mẫu
                </button>
              </div>

              <div className="flex justify-end gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-lg hover:bg-light-primary-container"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* #clockbox Modal */}
      {clockOpen && (
        <div
          id="clockbox"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 dark:bg-black/60 p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clock-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) setClockOpen(false);
          }}
        >
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg w-full max-w-sm p-gutter-lg text-center shadow-xl">
            <div className="flex items-center justify-between mb-gutter-md">
              <h2
                id="clock-heading"
                className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Ngày giờ hệ thống
              </h2>
              <button
                type="button"
                onClick={() => setClockOpen(false)}
                className="w-8 h-8 rounded inline-flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                aria-label="Đóng"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>
            <p className="text-title-md text-light-primary dark:text-dark-primary">
              {formatVietnameseWeekday(now)}
            </p>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-gutter-sm">
              {formatDateVi(
                `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
                  now.getDate()
                ).padStart(2, '0')}`
              )}
            </p>
            <p className="font-mono text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {formatTime12h(now, true)}
            </p>
          </div>
        </div>
      )}

      {/* #noticebox Modal */}
      {noticeOpen && (
        <div
          id="noticebox"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 dark:bg-black/60 p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-label="Thông báo vận hành dữ liệu"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNoticeOpen(false);
          }}
        >
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg w-full max-w-lg p-gutter-lg shadow-xl">
            <div className="flex items-center justify-between pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant mb-gutter-md">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Thông báo Data ({absentAlerts.length + openCareLogs.length + (health.missingPecCount > 0 ? 1 : 0)})
              </h2>
              <button
                type="button"
                onClick={() => setNoticeOpen(false)}
                className="w-8 h-8 rounded inline-flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
                aria-label="Đóng"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {absentAlerts.map((stu) => {
                const stats = computeStudentAttendance(store, stu);
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => {
                      setNoticeOpen(false);
                      openStudent360(stu.id);
                    }}
                    className="w-full text-left p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                        Cảnh báo chuyên cần: {stu.fullName}
                      </p>
                      <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Tỷ lệ {stats.pct}% · Nghỉ không phép liên tiếp: {stats.consecutiveAbsences} buổi
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-light-error-container text-light-on-error-container text-label-sm shrink-0">
                      Cần liên hệ
                    </span>
                  </button>
                );
              })}

              {openCareLogs.slice(0, 8).map((log) => {
                const stu = store.students.find((s) => s.id === log.studentId);
                return (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => navigate('attendance', 'care-log')}
                    className="w-full text-left p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                        Follow-up: {stu?.fullName || 'Học viên'}
                      </p>
                      <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2 whitespace-pre-line">
                        {log.content}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-warning-container text-on-warning-container text-label-sm shrink-0">
                      {log.status}
                    </span>
                  </button>
                );
              })}

              {(store.announcements || []).slice(0, 4).map((ann) => (
                <div
                  key={ann.id}
                  className="p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <p className="text-body-sm text-light-on-surface dark:text-dark-on-surface whitespace-pre-line">
                    {ann.text}
                  </p>
                  <p className="text-[11px] font-mono text-light-on-surface-variant mt-0.5">
                    {ann.date} · Thông báo hệ thống
                  </p>
                </div>
              ))}

              {health.missingPecCount > 0 && (
                <button
                  type="button"
                  onClick={() => navigate('schedule', 'pec')}
                  className="w-full text-left p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high flex items-start justify-between gap-2"
                >
                  <div>
                    <p className="text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                      {health.missingPecCount} học viên chưa cấp tài khoản PEC
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Nhấn để chuyển tới màn hình cấp PEC hàng loạt.
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container text-label-sm shrink-0">
                    Mở PEC
                  </span>
                </button>
              )}

              {absentAlerts.length === 0 &&
                openCareLogs.length === 0 &&
                health.missingPecCount === 0 && (
                  <p className="text-body-md text-light-on-surface-variant text-center py-6">
                    Tất cả dữ liệu đều ổn định, không có cảnh báo mới.
                  </p>
                )}
            </div>
          </div>
        </div>
      )}

      {/* #previewbox Lightbox */}
      {preview && (
        <div
          id="previewbox"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/65 p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-label="Cửa sổ xem ảnh học viên"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePreview();
          }}
        >
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg w-full max-w-md overflow-hidden shadow-xl">
            <header className="px-gutter-md py-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
              <span
                id="preview-caption"
                className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate"
              >
                {preview.caption}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewScale((s) => Math.min(2.4, +(s + 0.15).toFixed(2)))}
                  className="p-1.5 rounded hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  title="Phóng to"
                >
                  <Icon name="zoom_in" className="text-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)))}
                  className="p-1.5 rounded hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  title="Thu nhỏ"
                >
                  <Icon name="zoom_out" className="text-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  className="p-1.5 rounded hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  title="Đóng"
                >
                  <Icon name="close" className="text-[18px]" />
                </button>
              </div>
            </header>
            <div
              id="preview-stage"
              className="bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-lg flex items-center justify-center overflow-hidden min-h-[280px]"
            >
              <img
                id="preview-img"
                src={preview.src}
                alt={preview.caption}
                referrerPolicy="no-referrer"
                style={{ transform: `scale(${previewScale})` }}
                className="max-h-[320px] rounded-md border border-light-outline-variant dark:border-dark-outline-variant object-contain transition-transform duration-150"
              />
            </div>
          </div>
        </div>
      )}

      {/* #gatebox Confirmation Modal */}
      {gateConfirm && (
        <div
          id="gatebox"
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/50 dark:bg-black/65 p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-label="Việc cần xác nhận"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeGate();
          }}
        >
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg w-full max-w-md p-gutter-lg shadow-xl">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mb-2">
              {gateConfirm.title}
            </h2>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-gutter-md">
              {gateConfirm.description}
            </p>
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={closeGate}
                className="px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = gateConfirm.onConfirm;
                  closeGate();
                  fn();
                }}
                className={`px-gutter-md py-2 rounded text-label-md ${
                  gateConfirm.danger
                    ? 'bg-light-error text-light-on-error hover:opacity-90'
                    : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                }`}
              >
                {gateConfirm.confirmLabel || 'Xác nhận thực thi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* #toast */}
      {toastMessage && (
        <div
          id="toast"
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 px-gutter-md py-2.5 rounded-md bg-light-inverse-surface text-light-inverse-on-surface text-label-md shadow-lg flex items-center gap-2"
        >
          <Icon name="check_circle" className="text-[18px] text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </>
  );
};
