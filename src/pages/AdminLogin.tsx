import React, { useEffect, useState } from 'react';
import { BrandLogo } from '../components/BrandLogo';
import { Icon } from '../components/Icon';
import { useOcean } from '../context/OceanContext';
import { formatTime12h } from '../utils/oceanMath';

export const AdminLogin: React.FC = () => {
  const { login, currentAdmin } = useOcean();
  const [username, setUsername] = useState('25040392');
  const [password, setPassword] = useState('Origin2003');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [autoLock30m, setAutoLock30m] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clockText, setClockText] = useState(() => formatTime12h(new Date(), true));

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(formatTime12h(new Date(), true));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = login(username, password, remember, autoLock30m);
    if (!result.ok) {
      setErrorMsg(result.error || 'Tên tài khoản hoặc mật khẩu quản trị chưa chính xác.');
    } else {
      setErrorMsg(null);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Subtle Ocean EDU decorative wave layer */}
      <div
        className="decor pointer-events-none fixed inset-0 overflow-hidden z-0 ocean-wave-bg"
        aria-hidden="true"
      >
        <div className="sea-bed absolute inset-x-0 bottom-0 h-44 ocean-wave-band border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40" />
        <svg
          className="absolute bottom-0 inset-x-0 w-full h-36 opacity-25"
          viewBox="0 0 1440 160"
          preserveAspectRatio="none"
        >
          <path
            fill="#1578B8"
            d="M0,96 C240,144 480,48 720,96 C960,144 1200,48 1440,96 L1440,160 L0,160 Z"
          />
          <path
            fill="#0B8FD0"
            fillOpacity="0.45"
            d="M0,120 C320,70 640,155 960,110 C1200,76 1340,118 1440,128 L1440,160 L0,160 Z"
          />
        </svg>
      </div>

      {/* Main Mount #app */}
      <div
        id="app"
        className="relative z-10 min-h-screen flex flex-col justify-between p-gutter-lg"
      >
        {/* Top minimal bar */}
        <header className="w-full max-w-6xl mx-auto flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              ver 1.7.3 · Admin Portal
            </span>
          </div>
          <button
            type="button"
            onClick={() => setClockText(formatTime12h(new Date(), true))}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:border-light-primary transition-colors duration-state-change"
          >
            <Icon name="schedule" className="text-[16px] text-light-primary dark:text-dark-primary" />
            <span className="font-mono text-mono-sm tabular-nums">{clockText}</span>
          </button>
        </header>

        {/* Centered Admin Login Card */}
        <main className="flex-1 flex items-center justify-center py-gutter-xl">
          <section className="w-full max-w-[440px] bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-xl shadow-lg">
            {/* Brand Header */}
            <div className="flex flex-col items-center text-center gap-gutter-sm mb-gutter-lg">
              <div className="w-16 h-16 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-1.5 flex items-center justify-center">
                <BrandLogo className="w-full h-full" />
              </div>
              <div>
                <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                  Ocean EDU Admin
                </h1>
                <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  Hệ thống quản lý học viên &amp; vận hành đào tạo nội bộ
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container">
                <Icon name="verified_user" className="text-[14px]" />
                <span className="text-label-sm">Chỉ dành cho Quản trị viên (Admin)</span>
              </span>
            </div>

            {/* Inline Error Alert */}
            {errorMsg && (
              <div
                id="login-error-banner"
                className="mb-gutter-md p-gutter-sm rounded bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container border border-light-error/30 flex items-start gap-gutter-sm"
                role="alert"
              >
                <Icon name="error" className="text-[18px] mt-0.5 shrink-0" />
                <div className="text-body-sm">
                  <p className="font-semibold">Đăng nhập không thành công</p>
                  <p id="login-error-msg">{errorMsg}</p>
                </div>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="login-username"
                  className="text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  Tài khoản Admin
                </label>
                <div className="relative">
                  <Icon
                    name="person"
                    className="text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    id="login-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Nhập mã quản trị viên..."
                    required
                    className="w-full pl-10 pr-3 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-mono text-mono-md placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-label-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Mật khẩu
                  </label>
                  <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Mã hóa cục bộ
                  </span>
                </div>
                <div className="relative">
                  <Icon
                    name="lock"
                    className="text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    id="login-password"
                    name="password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Nhập mật khẩu..."
                    required
                    className="w-full pl-10 pr-10 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                  <button
                    type="button"
                    aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 inline-flex items-center justify-center rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    <Icon name={showPass ? 'visibility_off' : 'visibility'} className="text-[18px]" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-gutter-sm pt-1 flex-wrap">
                <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                  />
                  <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Ghi nhớ phiên trên máy này
                  </span>
                </label>
                <label className="inline-flex items-center gap-gutter-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoLock30m}
                    onChange={(e) => setAutoLock30m(e.target.checked)}
                    className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                  />
                  <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Tự khóa sau 30p
                  </span>
                </label>
              </div>

              <button
                type="submit"
                className="w-full mt-gutter-xs inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change"
              >
                <Icon name="login" className="text-[18px]" />
                <span>Đăng nhập vào hệ thống</span>
              </button>
            </form>

            {/* Data Source Info */}
            <div className="mt-gutter-lg pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="database" className="text-[16px] text-light-primary dark:text-dark-primary" />
                <span>
                  Nguồn lưu:{' '}
                  <code className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                    oceanEdu.v1
                  </code>
                </span>
              </span>
              <span>Không hỗ trợ tự đăng ký</span>
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="w-full max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-gutter-sm text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span>Ocean EDU - Student management list (Unofficial) · Nội bộ Quản trị viên</span>
          <span>
            Skin hiện tại:{' '}
            <strong className="text-light-on-surface dark:text-dark-on-surface">
              {currentAdmin?.appearance?.skin === 'dark'
                ? 'Dark Mode 2020s'
                : 'Default (Sóng biển)'}
            </strong>
          </span>
        </footer>
      </div>
    </div>
  );
};
