'use client';

import { useToken } from '@chakra-ui/react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import type { TimeseriesPoint } from '@/data/types';

/** Compact trend for the dashboard widget — no axes, no grid, endpoint emphasised. */
export function Sparkline({
  points,
  height = 56,
}: {
  points: TimeseriesPoint[];
  height?: number;
}) {
  const [accent] = useToken('colors', ['teal.500']);
  const last = points.length - 1;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={points} margin={{ top: 4, right: 3, bottom: 0, left: 3 }}>
        <defs>
          <linearGradient id="sparklineFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity={0.32} />
            <stop offset="100%" stopColor={accent} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area
          type="monotone"
          dataKey="count"
          stroke={accent}
          strokeWidth={1.8}
          fill="url(#sparklineFill)"
          isAnimationActive={false}
          dot={(props) => {
            const { cx, cy, index, key } = props as {
              cx: number;
              cy: number;
              index: number;
              key?: string;
            };
            if (index !== last) return <g key={key ?? `dot-${index}`} />;
            return <circle key={key ?? 'endpoint'} cx={cx} cy={cy} r={3} fill={accent} />;
          }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
