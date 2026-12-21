import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'خطای غیرمنتظره‌ای رخ داد.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center p-6 bg-[#F6F8F7] dark:bg-[#111715] text-[#1C2924] dark:text-[#E7EFEA]"
        >
          <div className="max-w-md w-full bg-white dark:bg-[#18201D] border border-[#E4EBE7] dark:border-[#26332E] rounded-2xl p-6 space-y-4">
            <h1 className="text-lg font-semibold">مشکلی در بارگذاری صفحه پیش آمد</h1>
            <p className="text-sm text-[#52665E] dark:text-[#96AAA1] leading-relaxed">
              لطفاً صفحه را بازنشانی کنید. در صورت تکرار، اتصال اینترنت یا حساب کاربری خود را بررسی نمایید.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded-xl bg-[#2D6A5B] hover:bg-[#235548] dark:bg-[#3B8773] dark:hover:bg-[#327361] text-white text-sm font-medium transition-colors"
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
