import React from 'react';

export default function TypingIndicatorBubble({ name }) {
  if (!name) return null;

  return (
    <div
      data-testid="typing-indicator-bubble"
      className="px-4 py-1.5 flex items-center gap-2 text-xs text-on-surface-variant shrink-0"
      aria-live="polite"
    >
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-variant border border-outline px-2.5 py-1">
        <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" />
        <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse [animation-delay:150ms]" />
        <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse [animation-delay:300ms]" />
      </span>
      <span className="font-medium truncate">{name} is typing...</span>
    </div>
  );
}
