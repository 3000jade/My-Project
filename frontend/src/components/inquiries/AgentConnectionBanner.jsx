import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowRightLeft, Clock } from 'lucide-react';
import { Badge } from '../ui';

const LIVE_CONNECT_WINDOW_SECONDS = 60;

function formatRemainingTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function AgentConnectionBanner({
  inquiryId,
  createdAt,
  reassignedInfo = null,
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (reassignedInfo) return undefined;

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
  }, [createdAt, inquiryId, reassignedInfo]);

  if (reassignedInfo) {
    return (
      <div
        data-testid="agent-reassigned-banner"
        className={`px-4 py-3 border-b border-slate-200 bg-slate-100 text-slate-700 text-xs shrink-0 motion-safe:transition-opacity motion-safe:duration-500 ${
          reassignedInfo.fadingOut ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <ArrowRightLeft className="size-4 text-primary shrink-0" aria-hidden="true" />
            <span className="font-semibold text-on-surface">
              Client moved to a new agent
            </span>
            {reassignedInfo.newAgentName && (
              <span className="text-on-surface-variant truncate">
                ({reassignedInfo.newAgentName})
              </span>
            )}
          </div>
          <Badge variant="outline" className="normal-case tracking-normal text-xs bg-surface">
            Removing from inbox...
          </Badge>
        </div>
      </div>
    );
  }

  const remainingSeconds = Math.max(0, LIVE_CONNECT_WINDOW_SECONDS - elapsedSeconds);
  const isMissed = remainingSeconds <= 0;
  const progressPercent = Math.max(
    0,
    Math.min(100, (remainingSeconds / LIVE_CONNECT_WINDOW_SECONDS) * 100)
  );

  return (
    <div
      data-testid="session-connection-banner"
      data-session-status={isMissed ? 'missed' : 'waiting'}
      className={`px-4 py-2.5 border-b text-xs shrink-0 flex flex-col gap-2 ${
        isMissed
          ? 'bg-amber-50/90 border-amber-300 text-amber-900'
          : 'bg-amber-50 border-amber-200 text-amber-900'
      }`}
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          {isMissed ? (
            <>
              <AlertCircle className="size-4 text-amber-700 shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <Badge
                  data-testid="missed-connection-badge"
                  variant="outline"
                  className="bg-amber-100 text-amber-900 border-amber-300 normal-case tracking-normal font-semibold shrink-0"
                >
                  Awaiting Response
                </Badge>
                <span className="font-medium text-amber-900">
                  Client is waiting — send a reply below to connect.
                </span>
              </div>
            </>
          ) : (
            <>
              <Clock
                className="size-4 text-amber-600 shrink-0 motion-safe:animate-pulse"
                aria-hidden="true"
              />
              <span className="font-semibold text-on-surface">
                Client is waiting — reply below to connect
              </span>
              <span
                data-testid="agent-connect-countdown"
                className="text-amber-700 font-semibold tabular-nums shrink-0"
              >
                {formatRemainingTime(remainingSeconds)} left
              </span>
            </>
          )}
        </div>
      </div>

      {!isMissed && (
        <div
          aria-hidden="true"
          className="h-1.5 w-full rounded-full bg-amber-200/70 overflow-hidden"
        >
          <div
            data-testid="agent-connect-progress-bar"
            className="h-full rounded-full bg-amber-500 motion-safe:transition-all motion-safe:duration-1000 ease-linear"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      )}
    </div>
  );
}
