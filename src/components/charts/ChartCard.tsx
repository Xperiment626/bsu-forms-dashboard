'use client';

import { Card, CardBody, CardHeader, HStack, Heading, Spacer, Text } from '@chakra-ui/react';

export function ChartCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card variant="outline" h="full">
      <CardHeader pb={1}>
        <HStack align="start" gap={3}>
          <div>
            <Heading size="sm">{title}</Heading>
            {subtitle && (
              <Text fontSize="xs" color="chakra-subtle-text" mt={0.5}>
                {subtitle}
              </Text>
            )}
          </div>
          <Spacer />
          {action}
        </HStack>
      </CardHeader>
      <CardBody pt={2}>{children}</CardBody>
    </Card>
  );
}
