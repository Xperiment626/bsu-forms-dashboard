'use client';

import { useMemo, useState } from 'react';
import NextLink from 'next/link';
import {
  Badge,
  Box,
  Button,
  ButtonGroup,
  Card,
  CardBody,
  Grid,
  GridItem,
  HStack,
  Heading,
  Link,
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
import { mdiFileDocumentOutline } from '@mdi/js';
import type { FormStatus, FormSummary, TreeGrouping, TreeNode } from '@/data/types';
import { TreePanel } from '@/components/TreePanel';
import { FormStatusBadge } from '@/components/StatusBadge';
import { EmptyState, ErrorState, ListSkeleton, TableSkeleton } from '@/components/States';
import { useApi } from '@/hooks/useApi';
import { formatNumber, formatRelative } from '@/lib/format';

export default function FormsBrowserPage() {
  const [grouping, setGrouping] = useState<TreeGrouping>('department');
  const [selected, setSelected] = useState<TreeNode | null>(null);
  const [status, setStatus] = useState<FormStatus | 'all'>('all');

  const tree = useApi<{ tree: TreeNode[] }>(`/api/tree?groupBy=${grouping}`);

  const formsUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (selected) {
      if (selected.kind === 'department') params.set('departmentId', selected.id);
      else if (selected.kind === 'site') params.set('siteId', selected.id);
      else if (selected.kind === 'group') {
        params.set('pathPrefix', `/sitecore/content/${selected.id.replace(/^path:/, '')}/`);
      }
    }
    if (status !== 'all') params.set('status', status);
    const qs = params.toString();
    return `/api/forms${qs ? `?${qs}` : ''}`;
  }, [selected, status]);

  const forms = useApi<{ forms: FormSummary[] }>(formsUrl);

  const switchGrouping = (next: TreeGrouping) => {
    setGrouping(next);
    setSelected(null);
  };

  return (
    <Grid templateColumns={{ base: '1fr', lg: '290px 1fr' }} gap={4} alignItems="start">
      {/* ---------------- Tree ---------------- */}
      <GridItem>
        <Card variant="outline" position={{ lg: 'sticky' }} top={{ lg: '88px' }}>
          <CardBody>
            <Stack spacing={3}>
              <Box>
                <Heading size="xs" mb={2}>
                  Group by
                </Heading>
                <ButtonGroup size="xs" isAttached variant="outline" width="full">
                  <Button
                    flex="1"
                    onClick={() => switchGrouping('department')}
                    isActive={grouping === 'department'}
                  >
                    Department
                  </Button>
                  <Button
                    flex="1"
                    onClick={() => switchGrouping('path')}
                    isActive={grouping === 'path'}
                  >
                    Content path
                  </Button>
                </ButtonGroup>
                <Text fontSize="xs" color="chakra-subtle-text" mt={2}>
                  {grouping === 'department'
                    ? 'Site → department. Two levels, matching how staff are organised.'
                    : 'Mirrors the Sitecore content tree — note the uneven depth.'}
                </Text>
              </Box>

              <Box borderTopWidth="1px" pt={3}>
                {tree.isLoading && <ListSkeleton rows={7} />}
                {tree.error && <ErrorState message={tree.error} onRetry={tree.refetch} />}
                {tree.data && (
                  <TreePanel
                    nodes={tree.data.tree}
                    selectedId={selected?.id ?? null}
                    onSelect={setSelected}
                  />
                )}
              </Box>
            </Stack>
          </CardBody>
        </Card>
      </GridItem>

      {/* ---------------- Forms list ---------------- */}
      <GridItem minW={0}>
        <Card variant="outline">
          <CardBody>
            <HStack mb={4} align="center" wrap="wrap" gap={3}>
              <Box>
                <Heading size="sm">{selected ? selected.label : 'All forms'}</Heading>
                <Text fontSize="xs" color="chakra-subtle-text">
                  {forms.data
                    ? `${formatNumber(forms.data.forms.length)} form${
                        forms.data.forms.length === 1 ? '' : 's'
                      }`
                    : 'Loading…'}
                </Text>
              </Box>
              <Box flex="1" />
              <Select
                size="sm"
                maxW="160px"
                value={status}
                onChange={(e) => setStatus(e.target.value as FormStatus | 'all')}
                aria-label="Filter by form status"
              >
                <option value="all">All statuses</option>
                <option value="active">Active only</option>
                <option value="archived">Archived only</option>
              </Select>
            </HStack>

            {forms.isLoading && <TableSkeleton rows={9} columns={5} />}
            {forms.error && <ErrorState message={forms.error} onRetry={forms.refetch} />}

            {forms.data &&
              (forms.data.forms.length === 0 ? (
                <EmptyState
                  title="No forms here"
                  description="Nothing matches this part of the tree with the current status filter."
                  icon={mdiFileDocumentOutline}
                />
              ) : (
                <TableContainer>
                  <Table size="sm" variant="simple">
                    <Thead>
                      <Tr>
                        <Th>Form</Th>
                        <Th>Department</Th>
                        <Th isNumeric>Submissions</Th>
                        <Th isNumeric>Unread</Th>
                        <Th>Last received</Th>
                        <Th>Status</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {forms.data.forms.map((form) => (
                        <Tr key={form.id} _hover={{ bg: 'blackAlpha.50' }}>
                          <Td maxW="330px">
                            <Link
                              as={NextLink}
                              href={`/standalone/forms/${form.id}`}
                              fontWeight="medium"
                              noOfLines={1}
                              display="block"
                            >
                              {form.name}
                            </Link>
                            <Text
                              fontSize="2xs"
                              color="chakra-subtle-text"
                              noOfLines={1}
                              title={form.sitecorePath}
                            >
                              {form.sitecorePath}
                            </Text>
                          </Td>
                          <Td>
                            <Text fontSize="xs">{form.departmentName}</Text>
                            <Text fontSize="2xs" color="chakra-subtle-text">
                              {form.siteName}
                            </Text>
                          </Td>
                          <Td isNumeric sx={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatNumber(form.submissionCount)}
                          </Td>
                          <Td isNumeric>
                            {form.unreadCount > 0 ? (
                              <Badge colorScheme="orange" variant="solid">
                                {formatNumber(form.unreadCount)}
                              </Badge>
                            ) : (
                              <Text color="chakra-subtle-text">—</Text>
                            )}
                          </Td>
                          <Td>
                            <Text fontSize="xs" color="chakra-subtle-text">
                              {form.lastSubmissionAt
                                ? formatRelative(form.lastSubmissionAt)
                                : 'never'}
                            </Text>
                          </Td>
                          <Td>
                            <FormStatusBadge status={form.status} />
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              ))}
          </CardBody>
        </Card>
      </GridItem>
    </Grid>
  );
}
