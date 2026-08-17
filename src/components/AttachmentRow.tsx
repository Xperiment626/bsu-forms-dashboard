'use client';

import { useState } from 'react';
import { Button, HStack, Stack, Text, useToast } from '@chakra-ui/react';
import Icon from '@mdi/react';
import {
  mdiDownloadOutline,
  mdiFileDocumentOutline,
  mdiFileImageOutline,
  mdiFilePdfBox,
} from '@mdi/js';
import type { Attachment } from '@/data/types';
import { formatBytes } from '@/lib/format';

function iconFor(contentType: string): string {
  if (contentType.startsWith('image/')) return mdiFileImageOutline;
  if (contentType === 'application/pdf') return mdiFilePdfBox;
  return mdiFileDocumentOutline;
}

/**
 * The two-step download.
 *
 * Never a plain <a href> to the file: the client asks the API to authorize and mint a
 * short-lived URL, and only then fetches. In phase 2 that URL points straight at blob
 * storage instead of at us — this component does not change.
 */
export function AttachmentRow({ attachment }: { attachment: Attachment }) {
  const [isRequesting, setIsRequesting] = useState(false);
  const toast = useToast();

  const download = async () => {
    setIsRequesting(true);
    try {
      const response = await fetch(`/api/attachments/${attachment.id}/signed-url`, {
        method: 'POST',
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? 'Could not prepare that download.');
      }

      const { url, filename } = (await response.json()) as { url: string; filename: string };

      // Anchor + programmatic click rather than assigning location: the app runs in an
      // iframe, and navigating it away would tear down the dashboard.
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch (error) {
      toast({
        status: 'error',
        title: 'Download failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        duration: 6000,
        isClosable: true,
      });
    } finally {
      setIsRequesting(false);
    }
  };

  return (
    <HStack
      spacing={3}
      py={2.5}
      px={3}
      borderWidth="1px"
      borderRadius="md"
      align="center"
      _hover={{ bg: 'blackAlpha.50' }}
    >
      <Text color="chakra-subtle-text" display="flex">
        <Icon path={iconFor(attachment.contentType)} size={0.9} />
      </Text>

      <Stack spacing={0} flex="1" minW={0}>
        <Text fontSize="sm" fontWeight="medium" noOfLines={1} title={attachment.filename}>
          {attachment.filename}
        </Text>
        <Text fontSize="xs" color="chakra-subtle-text" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {formatBytes(attachment.sizeBytes)}
        </Text>
      </Stack>

      <Button
        size="xs"
        variant="outline"
        leftIcon={<Icon path={mdiDownloadOutline} size={0.6} />}
        onClick={download}
        isLoading={isRequesting}
        loadingText="Preparing"
      >
        Download
      </Button>
    </HStack>
  );
}
