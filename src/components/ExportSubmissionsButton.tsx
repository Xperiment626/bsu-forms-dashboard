'use client';

import { useState } from 'react';
import { Button, Tooltip, useToast } from '@chakra-ui/react';
import Icon from '@mdi/react';
import { mdiFileExcelOutline } from '@mdi/js';
import { formatNumber } from '@/lib/format';

interface ExportSubmissionsButtonProps {
  formId: string;
  /** The filters currently applied to the table, so the file matches what is on screen. */
  params: Record<string, string>;
  /** Rows the current filter matches. Used only to disable the button and label it. */
  matchingCount: number | null;
  isDisabled?: boolean;
}

/** Pulls the server-chosen filename out of Content-Disposition, with a sane fallback. */
function filenameFrom(header: string | null): string {
  const match = header ? /filename="?([^"]+)"?/.exec(header) : null;
  return match?.[1] ?? 'submissions.xlsx';
}

/**
 * Downloads the export as a blob rather than pointing a link at the endpoint.
 *
 * Two reasons: the app runs in an iframe, so navigating to the URL would tear down
 * the dashboard; and a failed export needs to surface its message as a toast instead
 * of replacing the page with a JSON error body.
 */
export function ExportSubmissionsButton({
  formId,
  params,
  matchingCount,
  isDisabled,
}: ExportSubmissionsButtonProps) {
  const [isExporting, setIsExporting] = useState(false);
  const toast = useToast();

  const nothingToExport = matchingCount === 0;

  const runExport = async () => {
    setIsExporting(true);
    let objectUrl: string | null = null;

    try {
      const query = new URLSearchParams(params).toString();
      const response = await fetch(`/api/forms/${formId}/export${query ? `?${query}` : ''}`);

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? 'The export could not be generated.');
      }

      const blob = await response.blob();
      const filename = filenameFrom(response.headers.get('Content-Disposition'));

      objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      const rows = Number(response.headers.get('X-Export-Rows') ?? 0);
      const truncated = response.headers.get('X-Export-Truncated') === 'true';
      const totalMatching = Number(response.headers.get('X-Export-Total-Matching') ?? rows);

      toast({
        status: truncated ? 'warning' : 'success',
        title: truncated ? 'Export truncated' : 'Export ready',
        description: truncated
          ? `${formatNumber(rows)} of ${formatNumber(totalMatching)} matching submissions were exported. Narrow the date range to get the rest.`
          : `${formatNumber(rows)} submission${rows === 1 ? '' : 's'} exported to ${filename}.`,
        duration: truncated ? 9000 : 5000,
        isClosable: true,
      });
    } catch (error) {
      toast({
        status: 'error',
        title: 'Export failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        duration: 7000,
        isClosable: true,
      });
    } finally {
      // Revoked on the next tick so the click has already been handed to the browser.
      if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl!), 10_000);
      setIsExporting(false);
    }
  };

  return (
    <Tooltip
      label={
        nothingToExport
          ? 'No submissions match the current filters'
          : 'Downloads an .xlsx of every submission matching the filters above — not just this page'
      }
      placement="top"
      hasArrow
      openDelay={400}
    >
      <span>
        <Button
          size="sm"
          variant="outline"
          colorScheme="green"
          leftIcon={<Icon path={mdiFileExcelOutline} size={0.7} />}
          onClick={runExport}
          isLoading={isExporting}
          loadingText="Preparing"
          isDisabled={isDisabled || nothingToExport}
        >
          {matchingCount === null
            ? 'Export to Excel'
            : `Export ${formatNumber(matchingCount)} to Excel`}
        </Button>
      </span>
    </Tooltip>
  );
}
