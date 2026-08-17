'use client';

import NextLink from 'next/link';
import {
  Box,
  Card,
  CardBody,
  HStack,
  Heading,
  Link,
  Skeleton,
  Stack,
  Text,
} from '@chakra-ui/react';
import Icon from '@mdi/react';
import { mdiOpenInNew, mdiTrendingDown, mdiTrendingNeutral, mdiTrendingUp } from '@mdi/js';
import type { AnalyticsSummary, TimeseriesPoint } from '@/data/types';
import { Sparkline } from '@/components/charts/Sparkline';
import { ErrorState } from '@/components/States';
import { useApi } from '@/hooks/useApi';
import { formatDelta, formatNumber } from '@/lib/format';

/**
 * Dashboard widget extension point.
 *
 * Constrained to roughly 400x300 on the Sitecore site dashboard, so this is a tile,
 * not a report: one headline number, its direction, a trend, and the one figure that
 * prompts action. Everything else lives in the standalone app.
 */
export default function DashboardWidgetPage() {
  const summary = useApi<AnalyticsSummary>('/api/analytics/summary');
  const series = useApi<{ points: TimeseriesPoint[] }>('/api/analytics/timeseries?days=30');

  const delta = summary.data?.deltaPct ?? null;
  const trendIcon =
    delta === null || Math.round(delta) === 0
      ? mdiTrendingNeutral
      : delta > 0
        ? mdiTrendingUp
        : mdiTrendingDown;
  const trendColor =
    delta === null || Math.round(delta) === 0 ? 'gray.500' : delta > 0 ? 'green.600' : 'red.600';

  return (
    <Box p={3} minH="100vh" bg="chakra-body-bg">
      <Card variant="outline" h="full">
        <CardBody>
          <Stack spacing={3} h="full">
            <HStack justify="space-between" align="start">
              <Stack spacing={0}>
                <Heading size="xs">Form submissions</Heading>
                <Text fontSize="2xs" color="chakra-subtle-text">
                  Last 30 days · sample data
                </Text>
              </Stack>
              <Link
                as={NextLink}
                href="/standalone"
                fontSize="2xs"
                display="flex"
                alignItems="center"
                gap={1}
                color="primary"
              >
                Open
                <Icon path={mdiOpenInNew} size={0.5} />
              </Link>
            </HStack>

            {summary.error && <ErrorState message={summary.error} onRetry={summary.refetch} />}

            {!summary.error && (
              <>
                <HStack align="baseline" spacing={2}>
                  {summary.isLoading ? (
                    <Skeleton height="34px" width="88px" />
                  ) : (
                    <Text
                      fontSize="4xl"
                      fontWeight="bold"
                      lineHeight="1"
                      sx={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatNumber(summary.data?.submissions30d ?? 0)}
                    </Text>
                  )}
                  {summary.data && (
                    <HStack spacing={0.5} color={trendColor}>
                      <Icon path={trendIcon} size={0.7} />
                      <Text fontSize="xs" fontWeight="medium">
                        {formatDelta(delta)}
                      </Text>
                    </HStack>
                  )}
                </HStack>

                <Box flex="1" minH="56px">
                  {series.isLoading ? (
                    <Skeleton height="56px" borderRadius="md" />
                  ) : series.data ? (
                    <Sparkline points={series.data.points} />
                  ) : null}
                </Box>

                <HStack
                  justify="space-between"
                  borderTopWidth="1px"
                  pt={2.5}
                  fontSize="xs"
                  color="chakra-subtle-text"
                >
                  <Text>Unread backlog</Text>
                  {summary.isLoading ? (
                    <Skeleton height="14px" width="34px" />
                  ) : (
                    <Text
                      fontWeight="bold"
                      color={(summary.data?.unreadTotal ?? 0) > 0 ? 'orange.600' : undefined}
                      sx={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatNumber(summary.data?.unreadTotal ?? 0)}
                    </Text>
                  )}
                </HStack>
              </>
            )}
          </Stack>
        </CardBody>
      </Card>
    </Box>
  );
}
