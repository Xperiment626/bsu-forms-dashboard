'use client';

import { useMemo, useState } from 'react';
import NextLink from 'next/link';
import { useParams } from 'next/navigation';
import {
  Badge,
  Box,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Button,
  Card,
  CardBody,
  HStack,
  Heading,
  Input,
  Select,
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
import Icon from '@mdi/react';
import { mdiPaperclip } from '@mdi/js';
import type {
  FormWithFields,
  Paged,
  SubmissionListItem,
  SubmissionStatus,
} from '@/data/types';
import { ExportSubmissionsButton } from '@/components/ExportSubmissionsButton';
import { FormStatusBadge, SubmissionStatusBadge } from '@/components/StatusBadge';
import { SubmissionDrawer } from '@/components/SubmissionDrawer';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/States';
import { useApi } from '@/hooks/useApi';
import { displayValue, formatDateTime, formatNumber, isoDaysAgo, todayIso } from '@/lib/format';

const PAGE_SIZE = 25;

export default function FormDetailPage() {
  const params = useParams<{ id: string }>();
  const formId = params.id;

  const [status, setStatus] = useState<SubmissionStatus | 'all'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, SubmissionStatus>>({});

  const form = useApi<FormWithFields>(`/api/forms/${formId}`);

  const submissionsUrl = useMemo(() => {
    const search = new URLSearchParams({
      limit: String(PAGE_SIZE),
      offset: String(page * PAGE_SIZE),
    });
    if (status !== 'all') search.set('status', status);
    if (from) search.set('from', from);
    if (to) search.set('to', to);
    return `/api/forms/${formId}/submissions?${search.toString()}`;
  }, [formId, status, from, to, page]);

  const submissions = useApi<Paged<SubmissionListItem>>(submissionsUrl);

  // The export takes the same filters as the table, minus pagination — it exports
  // everything that matches, not the page you happen to be on.
  const exportParams = useMemo(() => {
    const next: Record<string, string> = {};
    if (status !== 'all') next.status = status;
    if (from) next.from = from;
    if (to) next.to = to;
    return next;
  }, [status, from, to]);

  // Any filter change invalidates the current page number. Done in the handlers rather
  // than an effect: resetting in an effect would render page 5 of the new filter once
  // before correcting itself, firing a wasted request.
  const changeStatus = (next: SubmissionStatus | 'all') => {
    setStatus(next);
    setPage(0);
  };
  const changeFrom = (next: string) => {
    setFrom(next);
    setPage(0);
  };
  const changeTo = (next: string) => {
    setTo(next);
    setPage(0);
  };

  const columns = useMemo(
    () => (form.data?.fields ?? []).filter((f) => f.type !== 'file').slice(0, 4),
    [form.data],
  );

  const total = submissions.data?.total ?? 0;
  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);

  const applyQuickRange = (days: number | null) => {
    if (days === null) {
      setFrom('');
      setTo('');
    } else {
      setFrom(isoDaysAgo(days));
      setTo(todayIso());
    }
    setPage(0);
  };

  return (
    <>
      <Breadcrumb fontSize="sm" mb={3} color="chakra-subtle-text">
        <BreadcrumbItem>
          <BreadcrumbLink as={NextLink} href="/standalone/forms">
            Forms
          </BreadcrumbLink>
        </BreadcrumbItem>
        {/* Two sibling conditionals rather than one Fragment: Breadcrumb injects a
            `separator` prop into each child, and a Fragment cannot receive props. */}
        {form.data && (
          <BreadcrumbItem>
            <Text>{form.data.form.departmentName}</Text>
          </BreadcrumbItem>
        )}
        {form.data && (
          <BreadcrumbItem isCurrentPage>
            <Text color="chakra-body-text" fontWeight="medium" noOfLines={1}>
              {form.data.form.name}
            </Text>
          </BreadcrumbItem>
        )}
      </Breadcrumb>

      {form.error && <ErrorState message={form.error} onRetry={form.refetch} />}

      {form.data && (
        <Card variant="outline" mb={4}>
          <CardBody>
            <HStack align="start" wrap="wrap" gap={4}>
              <Stack spacing={1} flex="1" minW="240px">
                <HStack spacing={2}>
                  <Heading size="md">{form.data.form.name}</Heading>
                  <FormStatusBadge status={form.data.form.status} />
                </HStack>
                <Text fontSize="xs" color="chakra-subtle-text">
                  {form.data.form.departmentName} · {form.data.form.siteName}
                </Text>
                <Text fontSize="2xs" color="chakra-subtle-text" wordBreak="break-all">
                  {form.data.form.sitecorePath}
                </Text>
              </Stack>

              <HStack spacing={6} align="start">
                <Stack spacing={0}>
                  <Text fontSize="2xs" color="chakra-subtle-text" textTransform="uppercase" letterSpacing="wider">
                    Submissions
                  </Text>
                  <Text fontSize="xl" fontWeight="bold" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(form.data.form.submissionCount)}
                  </Text>
                </Stack>
                <Stack spacing={0}>
                  <Text fontSize="2xs" color="chakra-subtle-text" textTransform="uppercase" letterSpacing="wider">
                    Unread
                  </Text>
                  <Text
                    fontSize="xl"
                    fontWeight="bold"
                    color={form.data.form.unreadCount > 0 ? 'orange.600' : undefined}
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatNumber(form.data.form.unreadCount)}
                  </Text>
                </Stack>
                <Stack spacing={0}>
                  <Text fontSize="2xs" color="chakra-subtle-text" textTransform="uppercase" letterSpacing="wider">
                    Fields
                  </Text>
                  <Text fontSize="xl" fontWeight="bold" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {form.data.fields.length}
                  </Text>
                </Stack>
              </HStack>
            </HStack>
          </CardBody>
        </Card>
      )}

      <Card variant="outline">
        <CardBody>
          <HStack mb={4} wrap="wrap" gap={3} align="end">
            <Box>
              <Text fontSize="2xs" color="chakra-subtle-text" mb={1} textTransform="uppercase" letterSpacing="wider">
                Status
              </Text>
              <Select
                size="sm"
                width="150px"
                value={status}
                onChange={(e) => changeStatus(e.target.value as SubmissionStatus | 'all')}
                aria-label="Filter submissions by status"
              >
                <option value="all">All</option>
                <option value="new">Unread</option>
                <option value="read">Read</option>
                <option value="archived">Archived</option>
              </Select>
            </Box>

            <Box>
              <Text fontSize="2xs" color="chakra-subtle-text" mb={1} textTransform="uppercase" letterSpacing="wider">
                From
              </Text>
              <Input
                size="sm"
                type="date"
                value={from}
                max={to || undefined}
                onChange={(e) => changeFrom(e.target.value)}
                aria-label="From date"
              />
            </Box>

            <Box>
              <Text fontSize="2xs" color="chakra-subtle-text" mb={1} textTransform="uppercase" letterSpacing="wider">
                To
              </Text>
              <Input
                size="sm"
                type="date"
                value={to}
                min={from || undefined}
                onChange={(e) => changeTo(e.target.value)}
                aria-label="To date"
              />
            </Box>

            <HStack spacing={1}>
              <Button size="xs" variant="ghost" onClick={() => applyQuickRange(30)}>
                30d
              </Button>
              <Button size="xs" variant="ghost" onClick={() => applyQuickRange(90)}>
                90d
              </Button>
              <Button size="xs" variant="ghost" onClick={() => applyQuickRange(null)}>
                Clear
              </Button>
            </HStack>

            <Box flex="1" />

            <ExportSubmissionsButton
              formId={formId}
              params={exportParams}
              matchingCount={submissions.data ? total : null}
              isDisabled={submissions.isLoading || submissions.error !== null}
            />
          </HStack>

          {submissions.isLoading && <TableSkeleton rows={10} columns={columns.length + 2} />}
          {submissions.error && (
            <ErrorState message={submissions.error} onRetry={submissions.refetch} />
          )}

          {submissions.data &&
            (submissions.data.items.length === 0 ? (
              <EmptyState
                title="No submissions match these filters"
                description="Try widening the date range or clearing the status filter."
              />
            ) : (
              <>
                <TableContainer>
                  <Table size="sm" variant="simple">
                    <Thead>
                      <Tr>
                        <Th width="150px">Received</Th>
                        {columns.map((field) => (
                          <Th key={field.id}>{field.label}</Th>
                        ))}
                        <Th width="60px">Files</Th>
                        <Th width="90px">Status</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {submissions.data.items.map((item) => {
                        const effectiveStatus = statusOverrides[item.id] ?? item.status;
                        return (
                          <Tr
                            key={item.id}
                            cursor="pointer"
                            onClick={() => setOpenId(item.id)}
                            _hover={{ bg: 'blackAlpha.50' }}
                            bg={effectiveStatus === 'new' ? 'orange.50' : undefined}
                          >
                            <Td whiteSpace="nowrap">
                              <Text fontSize="xs" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                                {formatDateTime(item.submittedAt)}
                              </Text>
                            </Td>
                            {columns.map((field) => (
                              <Td key={field.id} maxW="200px">
                                <Text fontSize="xs" noOfLines={1}>
                                  {displayValue(item.data[field.key])}
                                </Text>
                              </Td>
                            ))}
                            <Td>
                              {item.attachmentCount > 0 ? (
                                <HStack spacing={0.5} color="chakra-subtle-text">
                                  <Icon path={mdiPaperclip} size={0.55} />
                                  <Text fontSize="xs">{item.attachmentCount}</Text>
                                </HStack>
                              ) : (
                                <Text fontSize="xs" color="chakra-subtle-text">
                                  —
                                </Text>
                              )}
                            </Td>
                            <Td>
                              <SubmissionStatusBadge status={effectiveStatus} />
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table>
                </TableContainer>

                <HStack mt={4} justify="space-between">
                  <Text fontSize="xs" color="chakra-subtle-text" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(page * PAGE_SIZE + 1)}–
                    {formatNumber(Math.min((page + 1) * PAGE_SIZE, total))} of {formatNumber(total)}
                  </Text>
                  <HStack spacing={2}>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      isDisabled={page === 0}
                    >
                      Previous
                    </Button>
                    <Badge variant="subtle">
                      {page + 1} / {lastPage + 1}
                    </Badge>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                      isDisabled={page >= lastPage}
                    >
                      Next
                    </Button>
                  </HStack>
                </HStack>
              </>
            ))}
        </CardBody>
      </Card>

      <SubmissionDrawer
        submissionId={openId}
        isOpen={openId !== null}
        onClose={() => {
          setOpenId(null);
          form.refetch();
        }}
        onStatusChange={(id, next) =>
          setStatusOverrides((current) => ({ ...current, [id]: next }))
        }
      />
    </>
  );
}
