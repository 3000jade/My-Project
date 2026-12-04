import { Link } from 'react-router-dom';
import { CheckCircle2, MessageSquare, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

/**
 * Calm wrap-up card rendered in ChatWidget after either side ends the live chat session.
 */
export default function ChatEndedSummaryCard({
  endedByName,
  isLoggedIn = false,
  inquiryId,
  onStartNewChat,
}) {
  return (
    <Card
      data-testid="chat-ended-summary-card"
      className="mx-4 my-2 rounded-xl border border-outline bg-surface shadow-xs"
    >
      <CardContent className="p-4 flex flex-col gap-3">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-1 min-w-0">
            <p className="text-sm font-semibold text-on-surface">
              Live Chat Ended
            </p>
            <p className="text-xs text-on-surface-variant">
              {endedByName
                ? `Ended by ${endedByName}. `
                : ''}
              Your conversation transcript is saved{isLoggedIn ? ' in My Inquiries.' : '.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          {isLoggedIn && inquiryId && (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="flex-1 min-h-10 gap-1.5 border-outline text-on-surface"
            >
              <Link to={`/client/inquiries/${inquiryId}`}>
                <MessageSquare className="size-3.5" aria-hidden="true" />
                <span>View in My Inquiries</span>
              </Link>
            </Button>
          )}
          {onStartNewChat && (
            <Button
              type="button"
              size="sm"
              onClick={onStartNewChat}
              className="flex-1 min-h-10 gap-1.5 bg-primary hover:bg-primary-hover text-white"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Start a New Chat</span>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
