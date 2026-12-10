import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'خطای غیرمنتظره‌ای رخ داد.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex h-full w-full items-center justify-center bg-[#f6f4f0] p-6 text-right text-[#35312e]"
        >
          <div className="w-full max-w-md rounded-xl border border-[#e3ddd4] bg-white p-6 shadow-sm">
            <h1 className="text-lg font-bold text-[#2f2a26]">مشکلی در بارگذاری صفحه رخ داد</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#6b645c]">
              لطفاً صفحه را یک‌بار دیگر بارگذاری کنید. اگر مشکل ادامه داشت، اتصال اینترنت یا دسترسی
              حساب خود را بررسی نمایید.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#9a7b3e] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#856933]"
            >
              بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
