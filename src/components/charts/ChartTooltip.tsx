'use client';

import { Box, Stack, Text } from '@chakra-ui/react';
import { formatNumber } from '@/lib/format';

interface TooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
}

/**
 * Shared tooltip so every chart reads the same way: label on top, then one row per
 * series with its colour chip and a tabular figure.
 */
export function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter,
  valueLabel,
  nameMap,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  labelFormatter?: (value: string) => string;
  valueLabel?: string;
  nameMap?: Record<string, string>;
}) {
  if (!active || !payload?.length) return null;

  const heading =
    labelFormatter && typeof label === 'string' ? labelFormatter(label) : String(label ?? '');

  return (
    <Box
      bg="chakra-body-bg"
      borderWidth="1px"
      borderRadius="md"
      boxShadow="md"
      px={3}
      py={2}
      fontSize="xs"
    >
      <Text fontWeight="semibold" mb={payload.length > 1 ? 1.5 : 0.5}>
        {heading}
      </Text>
      <Stack spacing={1}>
        {payload.map((item, index) => {
          const key = String(item.dataKey ?? index);
          const name = nameMap?.[key] ?? item.name ?? key;
          return (
            <Stack key={key} direction="row" align="center" spacing={2}>
              {payload.length > 1 && (
                <Box w="8px" h="8px" borderRadius="2px" bg={item.color} flexShrink={0} />
              )}
              <Text color="chakra-subtle-text">{payload.length > 1 ? name : valueLabel}</Text>
              <Text fontWeight="semibold" sx={{ fontVariantNumeric: 'tabular-nums' }} ml="auto">
                {typeof item.value === 'number' ? formatNumber(item.value) : item.value}
              </Text>
            </Stack>
          );
        })}
      </Stack>
    </Box>
  );
}
