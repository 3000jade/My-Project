import React from 'react';
import { AlertCircle, X } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

const ERROR_COPY = {
  SLOT_TAKEN: {
    title: 'Time slot unavailable',
    body: 'This time slot has already been booked by someone else. Please pick another open slot.',
  },
  BUFFER_CONFLICT: {
    title: 'Buffer time conflict',
    body: 'This slot overlaps the required prep or travel buffer time around another booking. Choose a slightly earlier or later time.',
  },
  CUTOFF_VIOLATION: {
    title: 'Outside booking window',
    body: 'This change falls outside the allowed notice or cutoff window configured by your brokerage.',
  },
  OUTSIDE_WORKING_HOURS: {
    title: 'Outside working hours',
    body: 'This resource is unavailable or blocked off during the selected date and time.',
  },
  CAPACITY_CAP_EXCEEDED: {
    title: 'Booking limit reached',
    body: 'This resource has reached its daily or weekly booking limit.',
  },
  VERSION_CONFLICT: {
    title: 'Schedule updated elsewhere',
    body: 'Another team member just changed this booking. Refresh the schedule and try again.',
  },
};

export default function SchedulingErrorAlert({ error, onDismiss }) {
  if (!error) return null;
  const copy = ERROR_COPY[error.code] || {
    title: 'Could not complete scheduling action',
    body: error.message || 'Please check your selection and try again.',
  };

  return (
    <Alert variant="destructive" role="alert" aria-live="assertive" className="relative pr-10">
      <AlertCircle className="size-4" />
      <AlertTitle>{copy.title}</AlertTitle>
      <AlertDescription>{copy.body}</AlertDescription>
      {onDismiss && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Dismiss error"
          onClick={onDismiss}
          className="absolute right-2 top-2 size-7"
        >
          <X className="size-4" />
        </Button>
      )}
    </Alert>
  );
}
