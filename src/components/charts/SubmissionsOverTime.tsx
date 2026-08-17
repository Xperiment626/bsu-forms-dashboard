'use client';

import { useToken } from '@chakra-ui/react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TimeseriesPoint } from '@/data/types';
import { formatShortDate } from '@/lib/format';
import { ChartTooltip } from './ChartTooltip';

export function SubmissionsOverTime({
  points,
  height = 280,
}: {
  points: TimeseriesPoint[];
  height?: number;
}) {
  const [accent, grid, axis] = useToken('colors', ['teal.500', 'blackAlpha.200', 'gray.500']);

  // A 90-day daily axis cannot show 90 labels; roughly one every two weeks reads well.
  const tickInterval = Math.max(0, Math.floor(points.length / 7) - 1);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={points} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
        <defs>
          <linearGradient id="submissionsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity={0.35} />
            <stop offset="100%" stopColor={accent} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={grid} vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={formatShortDate}
          interval={tickInterval}
          tick={{ fontSize: 11, fill: axis }}
          tickLine={false}
          axisLine={{ stroke: grid }}
          minTickGap={12}
        />
        <YAxis
          allowDecimals={false}
          width={44}
          tick={{ fontSize: 11, fill: axis }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          content={<ChartTooltip labelFormatter={formatShortDate} valueLabel="submissions" />}
          cursor={{ stroke: accent, strokeWidth: 1, strokeDasharray: '3 3' }}
        />
        <Area
          type="monotone"
          dataKey="count"
          stroke={accent}
          strokeWidth={2}
          fill="url(#submissionsFill)"
          activeDot={{ r: 4, strokeWidth: 0 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
