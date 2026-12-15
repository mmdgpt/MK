export interface FormattedAuthError {
  code: string;
  message: string;
  isUnauthorizedDomain: boolean;
  suggestRedirect: boolean;
  hostname?: string;
  consoleAuthSettingsUrl?: string;
}

function extractFirebaseAuthCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i) || msg.match(/(auth\/[a-z0-9-]+)/i);
  return match ? match[1].toLowerCase() : 'unknown';
}

/**
 * Formats Firebase Auth sign-in errors into clear, actionable Persian diagnostics
 * instead of masking every failure behind a generic popup warning.
 */
export function formatAdminAuthError(
  err: unknown,
  hostname: string,
  projectId: string
): FormattedAuthError {
  const code = extractFirebaseAuthCode(err);
  const cleanHost = (hostname || '').trim();
  const consoleAuthSettingsUrl = projectId
    ? `https://console.firebase.google.com/project/${encodeURIComponent(
        projectId
      )}/authentication/settings`
    : undefined;

  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      message: cleanHost
        ? `دامنه «${cleanHost}» هنوز در بخش دامنه‌های مجاز فایربیس (Authorized domains) ثبت نشده است. این دامنه را یک‌بار در تنظیمات Authentication فایربیس اضافه کنید تا ورود گوگل روی آن فعال شود.`
        : 'این دامنه هنوز در بخش دامنه‌های مجاز فایربیس (Authorized domains) ثبت نشده است.',
      isUnauthorizedDomain: true,
      suggestRedirect: false,
      hostname: cleanHost || undefined,
      consoleAuthSettingsUrl,
    };
  }

  if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
    return {
      code,
      message:
        'مرورگر اجازه باز کردن پنجره پاپ‌آپ گوگل را نداد. از دکمه «ورود بدون پاپ‌آپ (مناسب موبایل)» استفاده کنید یا پاپ‌آپ مرورگر را مجاز کنید.',
      isUnauthorizedDomain: false,
      suggestRedirect: true,
    };
  }

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      code,
      message: 'پنجره ورود گوگل قبل از تکمیل بسته شد. لطفاً دوباره روی دکمه ورود کلیک کنید.',
      isUnauthorizedDomain: false,
      suggestRedirect: false,
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      code,
      message:
        'اتصال به سرور ورود گوگل برقرار نشد. وضعیت اینترنت یا فیلترشکن خود را بررسی کرده و دوباره تلاش کنید.',
      isUnauthorizedDomain: false,
      suggestRedirect: false,
    };
  }

  if (code === 'auth/web-storage-unsupported') {
    return {
      code,
      message:
        'ذخیره‌سازی کوکی‌ها در مرورگر غیرفعال است (حالت ناشناس یا محدودیت حریم خصوصی). لطفاً مرورگر را در حالت عادی باز کنید.',
      isUnauthorizedDomain: false,
      suggestRedirect: false,
    };
  }

  return {
    code,
    message:
      code !== 'unknown'
        ? `ورود با حساب گوگل انجام نشد (کد خطا: ${code}). لطفاً گزینه ورود بدون پاپ‌آپ را امتحان کنید یا وضعیت اتصال را بررسی کنید.`
        : 'ورود با حساب گوگل انجام نشد. لطفاً دوباره تلاش کنید یا از گزینه ورود بدون پاپ‌آپ استفاده کنید.',
    isUnauthorizedDomain: false,
    suggestRedirect: true,
  };
}
