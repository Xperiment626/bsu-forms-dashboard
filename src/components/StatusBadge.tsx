'use client';

import { Badge } from '@chakra-ui/react';
import type { FormStatus, SubmissionStatus } from '@/data/types';

const SUBMISSION_STYLES: Record<SubmissionStatus, { label: string; colorScheme: string }> = {
  new: { label: 'Unread', colorScheme: 'orange' },
  read: { label: 'Read', colorScheme: 'green' },
  archived: { label: 'Archived', colorScheme: 'gray' },
};

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
  const style = SUBMISSION_STYLES[status];
  return (
    <Badge colorScheme={style.colorScheme} variant={status === 'new' ? 'solid' : 'subtle'}>
      {style.label}
    </Badge>
  );
}

export function FormStatusBadge({ status }: { status: FormStatus }) {
  return (
    <Badge colorScheme={status === 'active' ? 'green' : 'gray'} variant="subtle">
      {status === 'active' ? 'Active' : 'Archived'}
    </Badge>
  );
}
