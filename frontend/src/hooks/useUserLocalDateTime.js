import { useState, useEffect } from 'react';

function getResolvedTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export function formatUserLocalDateTime(date = new Date(), { timeZone, locale } = {}) {
  const safeDate = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const resolvedTimeZone = timeZone || getResolvedTimeZone();
  const formatLocale = locale || 'en-US';

  try {
    const dateFormatter = new Intl.DateTimeFormat(formatLocale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      ...(resolvedTimeZone ? { timeZone: resolvedTimeZone } : {}),
    });

    const timeFormatter = new Intl.DateTimeFormat(formatLocale, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      ...(resolvedTimeZone ? { timeZone: resolvedTimeZone } : {}),
    });

    const tzFormatter = new Intl.DateTimeFormat(formatLocale, {
      timeZoneName: 'short',
      ...(resolvedTimeZone ? { timeZone: resolvedTimeZone } : {}),
    });

    const dateText = dateFormatter.format(safeDate);
    const timeText = timeFormatter.format(safeDate);
    const tzPart = tzFormatter
      .formatToParts(safeDate)
      .find((part) => part.type === 'timeZoneName')?.value;
    const timeZoneShort = tzPart || resolvedTimeZone || '';

    const formatted = timeZoneShort
      ? `${dateText} · ${timeText} ${timeZoneShort}`
      : `${dateText} · ${timeText}`;

    return {
      formatted,
      dateText,
      timeText,
      timeZoneShort,
      timeZoneName: resolvedTimeZone || timeZoneShort,
    };
  } catch {
    const fallbackText = safeDate.toLocaleString();
    return {
      formatted: fallbackText,
      dateText: fallbackText,
      timeText: '',
      timeZoneShort: '',
      timeZoneName: resolvedTimeZone || '',
    };
  }
}

export function useUserLocalDateTime() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let intervalId = null;

    const updateNow = () => setNow(new Date());
    const current = new Date();
    const msUntilNextMinute =
      60_000 - (current.getSeconds() * 1000 + current.getMilliseconds()) + 50;

    const timeoutId = setTimeout(() => {
      updateNow();
      intervalId = setInterval(updateNow, 60_000);
    }, msUntilNextMinute);

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        updateNow();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      clearTimeout(timeoutId);
      if (intervalId !== null) {
        clearInterval(intervalId);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, []);

  return formatUserLocalDateTime(now);
}
