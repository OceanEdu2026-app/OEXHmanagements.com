import React from 'react';
import { SESSION_KEY, STORAGE_KEY } from '../data/seed';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown) {
    console.error('[Ocean EDU Runtime Error]', error);
  }

  handleReset = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-6 shadow-lg flex flex-col gap-4">
          <h1 className="font-headline text-headline-md text-light-error">
            Ứng dụng gặp sự cố hiển thị
          </h1>
          <p className="text-body-sm text-light-on-surface-variant">
            Hệ thống đã chặn màn hình trắng để bảo vệ phiên làm việc của bạn. Bạn có thể tải lại trang hoặc đặt lại bộ đệm trình duyệt.
          </p>
          {this.state.errorMessage && (
            <pre className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-[12px] overflow-x-auto text-light-error">
              {this.state.errorMessage}
            </pre>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
            >
              Tải lại trang
            </button>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 rounded border border-light-error text-light-error text-label-md"
            >
              Xóa cache &amp; Khôi phục
            </button>
          </div>
        </div>
      </div>
    );
  }
}
