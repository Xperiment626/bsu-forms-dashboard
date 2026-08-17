'use client';

import { Card, CardBody, HStack, Stack, Text, Tooltip } from '@chakra-ui/react';
import Icon from '@mdi/react';
import { mdiInformationOutline, mdiTrendingDown, mdiTrendingNeutral, mdiTrendingUp } from '@mdi/js';

export type TileTone = 'neutral' | 'positive' | 'warning' | 'critical';

const TONE_COLOR: Record<TileTone, string> = {
  neutral: 'chakra-body-text',
  positive: 'green.600',
  warning: 'orange.600',
  critical: 'red.600',
};

export function KpiTile({
  label,
  value,
  caption,
  tone = 'neutral',
  trend,
  hint,
}: {
  label: string;
  value: string;
  caption?: string;
  tone?: TileTone;
  /** Direction of change, when the caption describes a delta. */
  trend?: 'up' | 'down' | 'flat';
  hint?: string;
}) {
  const trendIcon =
    trend === 'up' ? mdiTrendingUp : trend === 'down' ? mdiTrendingDown : mdiTrendingNeutral;

  return (
    <Card variant="outline" h="full">
      <CardBody>
        <Stack spacing={1.5}>
          <HStack spacing={1.5}>
            <Text
              fontSize="xs"
              fontWeight="medium"
              color="chakra-subtle-text"
              textTransform="uppercase"
              letterSpacing="wider"
            >
              {label}
            </Text>
            {hint && (
              <Tooltip label={hint} placement="top" hasArrow>
                <span>
                  <Icon path={mdiInformationOutline} size={0.55} color="currentColor" />
                </span>
              </Tooltip>
            )}
          </HStack>

          <Text
            fontSize="3xl"
            fontWeight="bold"
            lineHeight="1.1"
            color={TONE_COLOR[tone]}
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {value}
          </Text>

          {caption && (
            <HStack spacing={1} color="chakra-subtle-text">
              {trend && <Icon path={trendIcon} size={0.6} />}
              <Text fontSize="xs" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {caption}
              </Text>
            </HStack>
          )}
        </Stack>
      </CardBody>
    </Card>
  );
}
