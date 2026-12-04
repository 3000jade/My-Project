import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, UserCheck, MessageSquarePlus } from 'lucide-react';
import { ShadcnButton as Button } from '../ui';

function formatElapsedWait(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function ConnectingProgressBanner({
  sessionStatus = 'waiting',
  assignedAgentName,
  createdAt,
  onFallbackMessage,
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (sessionStatus !== 'waiting') return undefined;

    const computeElapsed = () => {
      if (!createdAt) return 0;
      const startMs = new Date(createdAt).getTime();
      if (Number.isNaN(startMs)) return 0;
      return Math.max(0, Math.floor((Date.now() - startMs) / 1000));
    };

    setElapsedSeconds(computeElapsed());
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => (createdAt ? computeElapsed() : prev + 1));
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionStatus, createdAt]);

  if (sessionStatus !== 'waiting') return null;

  const showFallbackOption = elapsedSeconds >= 180 && typeof onFallbackMessage === 'function';

  return (
    <div
      data-testid="connecting-progress-banner"
      data-session-status="waiting"
      className="px-4 py-3 border-b border-amber-200 bg-amber-50 text-amber-900 shrink-0"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 text-xs">
          <Clock className="size-4 text-amber-700 shrink-0 motion-safe:animate-pulse" aria-hidden="true" />
          <span className="font-semibold text-on-surface truncate">
            {assignedAgentName
              ? `Connecting you with ${assignedAgentName}...`
              : 'Connecting you with an available specialist...'}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs text-amber-700 font-medium tabular-nums shrink-0">
          <span>Waiting {formatElapsedWait(elapsedSeconds)}</span>
          <span aria-hidden="true">·</span>
          <span className="text-on-surface-variant">Usually replies in under 2 min</span>
        </div>
      </div>

      {/* 3-Step Progression Bar */}
      <ol
        aria-label="Connection progress"
        className="mt-2 grid grid-cols-3 gap-2 text-xs"
      >
        <li className="flex items-center gap-2 rounded-lg bg-surface border border-outline px-2 py-1.5 min-w-0">
          <CheckCircle2 className="size-4 text-primary shrink-0" aria-hidden="true" />
          <span className="font-medium text-on-surface truncate">Request Sent</span>
        </li>

        <li className="flex items-center gap-2 rounded-lg bg-surface border border-amber-300 px-2 py-1.5 min-w-0">
          <span
            className="size-2 rounded-full bg-amber-500 motion-safe:animate-ping shrink-0"
            aria-hidden="true"
          />
          <span className="font-semibold text-amber-800 truncate">Notifying Agent</span>
        </li>

        <li className="flex items-center gap-2 rounded-lg bg-surface-variant/70 border border-outline px-2 py-1.5 min-w-0">
          <UserCheck className="size-4 text-on-surface-variant shrink-0" aria-hidden="true" />
          <span className="font-medium text-on-surface-variant truncate">Connected</span>
        </li>
      </ol>

      {showFallbackOption && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-surface border border-outline px-3 py-2 text-xs">
          <span className="text-on-surface-variant">
            Taking longer than usual. Leave a message anyway — we will email you when they reply.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onFallbackMessage}
            className="h-8 px-3 shrink-0 gap-1.5"
          >
            <MessageSquarePlus className="size-3.5" aria-hidden="true" />
            <span>Leave a message</span>
          </Button>
        </div>
      )}
    </div>
  );
}

