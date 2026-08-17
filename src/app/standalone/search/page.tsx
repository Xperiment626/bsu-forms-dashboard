'use client';

import { Suspense, useState } from 'react';
import NextLink from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Card,
  CardBody,
  HStack,
  Heading,
  Link,
  Stack,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from '@chakra-ui/react';
import { mdiMagnify } from '@mdi/js';
import type { GlobalSearchResult } from '@/data/types';
import { SubmissionDrawer } from '@/components/SubmissionDrawer';
import { SubmissionStatusBadge } from '@/components/StatusBadge';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/States';
import { useApi } from '@/hooks/useApi';
import { displayValue, formatDateTime, formatNumber } from '@/lib/format';

/** Shows the first few answers so a result row is identifiable without opening it. */
function summarizeData(data: Record<string, unknown>): string {
  return (
    Object.values(data)
      .filter((v) => typeof v === 'string' && v.length > 0)
      .slice(0, 3)
      .map(displayValue)
      .join(' · ') || '—'
  );
}

function SearchResults() {
  const searchParams = useSearchParams();
  const query = searchParams.get('q') ?? '';
  const [openId, setOpenId] = useState<string | null>(null);

  const results = useApi<GlobalSearchResult>(
    query ? `/api/search?q=${encodeURIComponent(query)}` : null,
  );

  if (!query) {
    return (
      <EmptyState
        title="Search across every form"
        description="Search ignores the browse hierarchy entirely — it looks at form names, departments, and the contents of submissions."
        icon={mdiMagnify}
      />
    );
  }

  const hasResults =
    (results.data?.forms.length ?? 0) > 0 || (results.data?.submissions.length ?? 0) > 0;

  return (
    <Stack spacing={4}>
      <Heading size="sm">
        Results for “{query}”
        {results.data && (
          <Text as="span" fontWeight="normal" color="chakra-subtle-text" ml={2} fontSize="sm">
            {formatNumber(results.data.forms.length)} forms ·{' '}
            {formatNumber(results.data.submissions.length)} submissions
          </Text>
        )}
      </Heading>

      {results.isLoading && (
        <Card variant="outline">
          <CardBody>
            <TableSkeleton rows={6} columns={4} />
          </CardBody>
        </Card>
      )}

      {results.error && <ErrorState message={results.error} onRetry={results.refetch} />}

      {results.data && !hasResults && (
        <Card variant="outline">
          <CardBody>
            <EmptyState
              title="Nothing matched"
              description="Try a different name, department, or a value that would appear inside a submission."
              icon={mdiMagnify}
            />
          </CardBody>
        </Card>
      )}

      {results.data && results.data.forms.length > 0 && (
        <Card variant="outline">
          <CardBody>
            <Heading size="xs" mb={3}>
              Forms
            </Heading>
            <Stack spacing={2}>
              {results.data.forms.map((form) => (
                <HStack key={form.id} justify="space-between" py={1.5} borderBottomWidth="1px">
                  <Stack spacing={0} minW={0}>
                    <Link as={NextLink} href={`/standalone/forms/${form.id}`} fontWeight="medium" fontSize="sm">
                      {form.name}
                    </Link>
                    <Text fontSize="2xs" color="chakra-subtle-text" noOfLines={1}>
                      {form.departmentName} · {form.sitecorePath}
                    </Text>
                  </Stack>
                  <Text fontSize="xs" color="chakra-subtle-text" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(form.submissionCount)}
                  </Text>
                </HStack>
              ))}
            </Stack>
          </CardBody>
        </Card>
      )}

      {results.data && results.data.submissions.length > 0 && (
        <Card variant="outline">
          <CardBody>
            <Heading size="xs" mb={3}>
              Submissions
            </Heading>
            <TableContainer>
              <Table size="sm">
                <Thead>
                  <Tr>
                    <Th width="150px">Received</Th>
                    <Th>Form</Th>
                    <Th>Match</Th>
                    <Th width="90px">Status</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {results.data.submissions.map((row) => (
                    <Tr
                      key={row.submission.id}
                      cursor="pointer"
                      onClick={() => setOpenId(row.submission.id)}
                      _hover={{ bg: 'blackAlpha.50' }}
                    >
                      <Td whiteSpace="nowrap">
                        <Text fontSize="xs" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatDateTime(row.submission.submittedAt)}
                        </Text>
                      </Td>
                      <Td>
                        <Text fontSize="xs" fontWeight="medium" noOfLines={1}>
                          {row.formName}
                        </Text>
                        <Text fontSize="2xs" color="chakra-subtle-text">
                          {row.departmentName}
                        </Text>
                      </Td>
                      <Td maxW="360px">
                        <Text fontSize="xs" noOfLines={1} color="chakra-subtle-text">
                          {summarizeData(row.submission.data)}
                        </Text>
                      </Td>
                      <Td>
                        <SubmissionStatusBadge status={row.submission.status} />
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </TableContainer>
          </CardBody>
        </Card>
      )}

      <SubmissionDrawer
        submissionId={openId}
        isOpen={openId !== null}
        onClose={() => setOpenId(null)}
      />
    </Stack>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} columns={4} />}>
      <SearchResults />
    </Suspense>
  );
}
