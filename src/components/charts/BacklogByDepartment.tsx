'use client';

import { HStack, Box, Text, useToken } from '@chakra-ui/react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DepartmentStat } from '@/data/types';
import { ChartTooltip } from './ChartTooltip';

/**
 * Stacked deliberately: the unread segment is the actionable number, and stacking it
 * against handled volume shows whether a big backlog is a busy department or a stuck one.
 */
export function BacklogByDepartment({
  departments,
  height = 320,
}: {
  departments: DepartmentStat[];
  height?: number;
}) {
  const [unreadColor, handledColor, grid, axis] = useToken('colors', [
    'orange.400',
    'teal.100',
    'blackAlpha.200',
    'gray.600',
  ]);

  const data = departments.map((d) => ({
    name: d.departmentName,
    unread: d.unread,
    handled: Math.max(0, d.total - d.unread),
  }));

  return (
    <>
      <HStack spacing={4} mb={2} fontSize="xs" color="chakra-subtle-text">
        <HStack spacing={1.5}>
          <Box w="9px" h="9px" borderRadius="2px" bg={unreadColor} />
          <Text>Unread</Text>
        </HStack>
        <HStack spacing={1.5}>
          <Box w="9px" h="9px" borderRadius="2px" bg={handledColor} />
          <Text>Read or archived</Text>
        </HStack>
      </HStack>

      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: axis }}
            tickLine={false}
            axisLine={{ stroke: grid }}
            interval={0}
            angle={-18}
            textAnchor="end"
            height={58}
          />
          <YAxis
            allowDecimals={false}
            width={44}
            tick={{ fontSize: 11, fill: axis }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            content={
              <ChartTooltip nameMap={{ unread: 'Unread', handled: 'Read or archived' }} />
            }
            cursor={{ fill: grid }}
          />
          <Bar
            dataKey="unread"
            stackId="a"
            fill={unreadColor}
            radius={[0, 0, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="handled"
            stackId="a"
            fill={handledColor}
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </>
  );
}
