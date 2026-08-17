'use client';

import { useState } from 'react';
import { Button, ButtonGroup, Grid, GridItem, SimpleGrid } from '@chakra-ui/react';
import type {
  AnalyticsSummary,
  DepartmentStat,
  FormVolume,
  TimeseriesPoint,
} from '@/data/types';
import { KpiTile } from '@/components/KpiTile';
import { ChartCard } from '@/components/charts/ChartCard';
import { SubmissionsOverTime } from '@/components/charts/SubmissionsOverTime';
import { TopForms } from '@/components/charts/TopForms';
import { BacklogByDepartment } from '@/components/charts/BacklogByDepartment';
import { ChartSkeleton, EmptyState, ErrorState, TileSkeleton } from '@/components/States';
import { useApi } from '@/hooks/useApi';
import { formatBytes, formatDelta, formatNumber } from '@/lib/format';

const RANGES = [30, 90, 180] as const;

export default function OverviewPage() {
  const [days, setDays] = useState<number>(90);

  const summary = useApi<AnalyticsSummary>('/api/analytics/summary');
  const series = useApi<{ points: TimeseriesPoint[] }>(`/api/analytics/timeseries?days=${days}`);
  const topForms = useApi<{ forms: FormVolume[] }>('/api/analytics/top-forms?limit=10');
  const byDept = useApi<{ departments: DepartmentStat[] }>('/api/analytics/by-department');

  return (
    <>
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={4} mb={5}>
        {summary.isLoading &&
          Array.from({ length: 4 }).map((_, i) => <TileSkeleton key={i} />)}

        {summary.error && (
          <GridItem colSpan={{ base: 1, sm: 2, lg: 4 }}>
            <ErrorState message={summary.error} onRetry={summary.refetch} />
          </GridItem>
        )}

        {summary.data && (
          <>
            <KpiTile
              label="Submissions · 30d"
              value={formatNumber(summary.data.submissions30d)}
              caption={formatDelta(summary.data.deltaPct)}
              trend={
                summary.data.deltaPct === null || Math.round(summary.data.deltaPct) === 0
                  ? 'flat'
                  : summary.data.deltaPct > 0
                    ? 'up'
                    : 'down'
              }
            />
            <KpiTile
              label="Unread backlog"
              value={formatNumber(summary.data.unreadTotal)}
              caption="awaiting first review"
              tone={summary.data.unreadTotal > 300 ? 'critical' : 'warning'}
              hint="Submissions still marked new. This is the number a department head acts on."
            />
            <KpiTile
              label="Active forms"
              value={formatNumber(summary.data.activeForms)}
              caption={`${summary.data.totalForms - summary.data.activeForms} archived of ${formatNumber(
                summary.data.totalForms,
              )} total`}
              hint="Migrated sites always carry forms that no longer accept submissions."
            />
            <KpiTile
              label="Attachment storage"
              value={formatBytes(summary.data.attachmentBytes)}
              caption={`${formatNumber(summary.data.attachmentCount)} files`}
            />
          </>
        )}
      </SimpleGrid>

      <Grid templateColumns={{ base: '1fr', xl: '3fr 2fr' }} gap={4}>
        <GridItem>
          <ChartCard
            title="Submissions over time"
            subtitle="Daily volume — the summer trough and August intake ramp are the academic cycle"
            action={
              <ButtonGroup size="xs" isAttached variant="outline">
                {RANGES.map((range) => (
                  <Button
                    key={range}
                    onClick={() => setDays(range)}
                    isActive={days === range}
                    aria-pressed={days === range}
                  >
                    {range}d
                  </Button>
                ))}
              </ButtonGroup>
            }
          >
            {series.isLoading && <ChartSkeleton height={280} />}
            {series.error && <ErrorState message={series.error} onRetry={series.refetch} />}
            {series.data &&
              (series.data.points.length === 0 ? (
                <EmptyState title="No submissions in this window" />
              ) : (
                <SubmissionsOverTime points={series.data.points} />
              ))}
          </ChartCard>
        </GridItem>

        <GridItem>
          <ChartCard
            title="Unread backlog by department"
            subtitle="Who is behind, not just who is busy"
          >
            {byDept.isLoading && <ChartSkeleton height={320} />}
            {byDept.error && <ErrorState message={byDept.error} onRetry={byDept.refetch} />}
            {byDept.data &&
              (byDept.data.departments.length === 0 ? (
                <EmptyState title="No departments in scope" />
              ) : (
                <BacklogByDepartment departments={byDept.data.departments} />
              ))}
          </ChartCard>
        </GridItem>

        <GridItem colSpan={{ base: 1, xl: 2 }}>
          <ChartCard title="Top forms by volume" subtitle="All time, top 10">
            {topForms.isLoading && <ChartSkeleton height={320} />}
            {topForms.error && <ErrorState message={topForms.error} onRetry={topForms.refetch} />}
            {topForms.data &&
              (topForms.data.forms.length === 0 ? (
                <EmptyState title="No forms yet" />
              ) : (
                <TopForms forms={topForms.data.forms} />
              ))}
          </ChartCard>
        </GridItem>
      </Grid>
    </>
  );
}
