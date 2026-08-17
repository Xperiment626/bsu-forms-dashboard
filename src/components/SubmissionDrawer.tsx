'use client';

import { useState } from 'react';
import {
  Box,
  Button,
  ButtonGroup,
  Divider,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  HStack,
  Heading,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react';
import Icon from '@mdi/react';
import { mdiArchiveOutline, mdiCheckCircleOutline, mdiPaperclip } from '@mdi/js';
import type { SubmissionDetail, SubmissionStatus } from '@/data/types';
import { AttachmentRow } from './AttachmentRow';
import { SubmissionStatusBadge } from './StatusBadge';
import { ErrorState, ListSkeleton } from './States';
import { useApi } from '@/hooks/useApi';
import { displayValue, formatDateTime } from '@/lib/format';

export function SubmissionDrawer({
  submissionId,
  isOpen,
  onClose,
  onStatusChange,
}: {
  submissionId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusChange?: (id: string, status: SubmissionStatus) => void;
}) {
  const detail = useApi<SubmissionDetail>(
    isOpen && submissionId ? `/api/submissions/${submissionId}` : null,
  );
  const [isSaving, setIsSaving] = useState(false);
  const toast = useToast();

  /**
   * Status is derived, not synced. The optimistic override is tagged with the
   * submission it belongs to, so opening a different row cannot briefly show the
   * previous row's status — and no effect is needed to copy fetched data into state.
   */
  const [override, setOverride] = useState<{ id: string; status: SubmissionStatus } | null>(
    null,
  );
  const status: SubmissionStatus | null =
    override && override.id === submissionId
      ? override.status
      : (detail.data?.submission.status ?? null);

  const updateStatus = async (next: SubmissionStatus) => {
    if (!submissionId) return;
    const previous = status;

    // Optimistic: the UI moves immediately and rolls back only if the request fails.
    setOverride({ id: submissionId, status: next });
    onStatusChange?.(submissionId, next);
    setIsSaving(true);

    try {
      const response = await fetch(`/api/submissions/${submissionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? 'Could not update this submission.');
      }
    } catch (error) {
      setOverride(previous ? { id: submissionId, status: previous } : null);
      if (previous) onStatusChange?.(submissionId, previous);
      toast({
        status: 'error',
        title: 'Update failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Drawer isOpen={isOpen} placement="right" onClose={onClose} size="md">
      <DrawerOverlay />
      <DrawerContent>
        <DrawerCloseButton />
        <DrawerHeader borderBottomWidth="1px" pr={12}>
          <Stack spacing={1}>
            <Heading size="sm" noOfLines={1}>
              {detail.data?.form.name ?? 'Submission'}
            </Heading>
            {detail.data && (
              <HStack spacing={2}>
                <Text fontSize="xs" color="chakra-subtle-text" fontWeight="normal">
                  {formatDateTime(detail.data.submission.submittedAt)}
                </Text>
                {status && <SubmissionStatusBadge status={status} />}
              </HStack>
            )}
          </Stack>
        </DrawerHeader>

        <DrawerBody>
          {detail.isLoading && <ListSkeleton rows={8} />}
          {detail.error && <ErrorState message={detail.error} onRetry={detail.refetch} />}

          {detail.data && (
            <Stack spacing={5} pb={6}>
              <ButtonGroup size="sm" width="full">
                <Button
                  flex="1"
                  variant={status === 'read' ? 'solid' : 'outline'}
                  colorScheme={status === 'read' ? 'green' : 'gray'}
                  leftIcon={<Icon path={mdiCheckCircleOutline} size={0.7} />}
                  onClick={() => updateStatus(status === 'read' ? 'new' : 'read')}
                  isDisabled={isSaving}
                >
                  {status === 'read' ? 'Read' : 'Mark as read'}
                </Button>
                <Button
                  flex="1"
                  variant={status === 'archived' ? 'solid' : 'outline'}
                  colorScheme={status === 'archived' ? 'gray' : 'gray'}
                  leftIcon={<Icon path={mdiArchiveOutline} size={0.7} />}
                  onClick={() => updateStatus(status === 'archived' ? 'read' : 'archived')}
                  isDisabled={isSaving}
                >
                  {status === 'archived' ? 'Archived' : 'Archive'}
                </Button>
              </ButtonGroup>

              <Divider />

              {/* Fields render from form_fields metadata, in sortOrder, for every form shape. */}
              <Stack spacing={3.5}>
                {detail.data.fields.map((field) => {
                  if (field.type === 'file') return null;
                  const value = detail.data!.submission.data[field.key];
                  return (
                    <Box key={field.id}>
                      <Text
                        fontSize="2xs"
                        textTransform="uppercase"
                        letterSpacing="wider"
                        color="chakra-subtle-text"
                        fontWeight="medium"
                        mb={0.5}
                      >
                        {field.label}
                      </Text>
                      <Text fontSize="sm" whiteSpace="pre-wrap">
                        {displayValue(value)}
                      </Text>
                    </Box>
                  );
                })}
              </Stack>

              {detail.data.attachments.length > 0 && (
                <>
                  <Divider />
                  <Box>
                    <HStack spacing={1.5} mb={2.5} color="chakra-subtle-text">
                      <Icon path={mdiPaperclip} size={0.7} />
                      <Text fontSize="xs" fontWeight="semibold" textTransform="uppercase" letterSpacing="wider">
                        Attachments ({detail.data.attachments.length})
                      </Text>
                    </HStack>
                    <Stack spacing={2}>
                      {detail.data.attachments.map((attachment) => (
                        <AttachmentRow key={attachment.id} attachment={attachment} />
                      ))}
                    </Stack>
                  </Box>
                </>
              )}

              <Divider />
              <Stack spacing={1}>
                <Text fontSize="2xs" color="chakra-subtle-text" textTransform="uppercase" letterSpacing="wider">
                  Source
                </Text>
                <Text fontSize="xs" color="chakra-subtle-text" wordBreak="break-all">
                  {detail.data.submission.sourceUrl}
                </Text>
                <Text fontSize="2xs" color="chakra-subtle-text" mt={1}>
                  {detail.data.submission.id}
                </Text>
              </Stack>
            </Stack>
          )}
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
