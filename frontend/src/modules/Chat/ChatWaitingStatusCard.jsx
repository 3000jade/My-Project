import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Mail, RotateCcw, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

function formatCountdown(seconds) {
  const clamped = Math.max(0, Math.min(60, Math.floor(seconds)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Compact waiting status & 1-minute no-reply timeout card inside ChatWidget.
 */
export default function ChatWaitingStatusCard({
  agentName,
  startedAt,
  onReturnToAgents,
  onSendGeneralInquiry,
  onKeepWaiting,
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [keepWaiting, setKeepWaiting] = useState(false);

  useEffect(() => {
    const compute = () => {
      if (!startedAt) return 0;
      const ms = new Date(startedAt).getTime();
      if (Number.isNaN(ms)) return 0;
      return Math.max(0, Math.floor((Date.now() - ms) / 1000));
    };

    setElapsedSeconds(compute());
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => (startedAt ? compute() : prev + 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [startedAt]);

  const isTimedOut = elapsedSeconds >= 60 && !keepWaiting;
  const displayName = agentName || 'Licensed Agent';

  if (isTimedOut) {
    return (
      <Card
        data-testid="chat-waiting-timeout-card"
        className="mx-4 my-2 rounded-xl border border-amber-200 bg-amber-50 shadow-xs"
      >
        <CardContent className="p-4 flex flex-col gap-3">
          <div className="flex items-start gap-2">
            <Clock className="size-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex flex-col gap-1 min-w-0">
              <p className="text-sm font-semibold text-on-surface">
                {displayName} hasn&apos;t answered yet
              </p>
              <p className="text-xs text-on-surface-variant">
                How would you like to continue?
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            {onReturnToAgents && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onReturnToAgents}
                className="flex-1 min-h-10 gap-1.5 bg-surface border-outline text-on-surface hover:bg-surface-variant"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Return to Online Agents</span>
              </Button>
            )}
            {onSendGeneralInquiry && (
              <Button
                type="button"
                size="sm"
                onClick={onSendGeneralInquiry}
                className="flex-1 min-h-10 gap-1.5 bg-primary hover:bg-primary-hover text-white"
              >
                <Mail className="size-3.5" aria-hidden="true" />
                <span>Send a General Inquiry</span>
              </Button>
            )}
          </div>

          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => {
              setKeepWaiting(true);
              onKeepWaiting?.();
            }}
            className="self-center h-auto py-1 text-xs font-medium text-on-surface-variant hover:text-primary"
          >
            Keep waiting for {displayName}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      data-testid="chat-waiting-status-card"
      className="mx-4 my-2 rounded-xl border border-amber-200 bg-amber-50 shadow-xs"
    >
      <CardContent className="p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Clock className="size-4 text-amber-700 shrink-0 motion-safe:animate-pulse" aria-hidden="true" />
            <span className="font-semibold text-on-surface truncate">
              Waiting for {displayName} to connect...
            </span>
          </div>
          <span className="text-amber-700 font-medium tabular-nums shrink-0">
            {formatCountdown(elapsedSeconds)} / 1:00
          </span>
        </div>

        <ol aria-label="Connection steps" className="grid grid-cols-3 gap-2 text-xs">
          <li className="flex items-center gap-1.5 rounded-lg bg-surface border border-outline px-2 py-1.5 min-w-0">
            <CheckCircle2 className="size-3.5 text-primary shrink-0" aria-hidden="true" />
            <span className="font-medium text-on-surface truncate">Request Sent</span>
          </li>
          <li className="flex items-center gap-1.5 rounded-lg bg-surface border border-amber-300 px-2 py-1.5 min-w-0">
            <span className="size-2 rounded-full bg-amber-500 motion-safe:animate-ping shrink-0" aria-hidden="true" />
            <span className="font-semibold text-amber-800 truncate">Notifying</span>
          </li>
          <li className="flex items-center gap-1.5 rounded-lg bg-surface-variant/70 border border-outline px-2 py-1.5 min-w-0">
            <UserCheck className="size-3.5 text-on-surface-variant shrink-0" aria-hidden="true" />
            <span className="font-medium text-on-surface-variant truncate">Connected</span>
          </li>
        </ol>
      </CardContent>
    </Card>
  );
}
