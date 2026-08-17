'use client';

import { useToken } from '@chakra-ui/react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { FormVolume } from '@/data/types';
import { ChartTooltip } from './ChartTooltip';

function truncate(value: string, max = 26): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function TopForms({ forms, height = 320 }: { forms: FormVolume[]; height?: number }) {
  const [accent, grid, axis] = useToken('colors', ['teal.500', 'blackAlpha.200', 'gray.600']);

  const data = forms.map((f) => ({ ...f, shortName: truncate(f.formName) }));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid stroke={grid} horizontal={false} />
        <XAxis
          type="number"
          allowDecimals={false}
          tick={{ fontSize: 11, fill: axis }}
          tickLine={false}
          axisLine={{ stroke: grid }}
        />
        <YAxis
          type="category"
          dataKey="shortName"
          width={170}
          tick={{ fontSize: 11, fill: axis }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          content={<ChartTooltip valueLabel="submissions" />}
          cursor={{ fill: grid }}
        />
        <Bar dataKey="count" fill={accent} radius={[0, 3, 3, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
