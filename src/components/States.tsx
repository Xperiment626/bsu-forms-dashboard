'use client';

import {
  Alert,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Box,
  Button,
  Card,
  CardBody,
  Center,
  Skeleton,
  SkeletonText,
  Stack,
  Text,
  VStack,
} from '@chakra-ui/react';
import Icon from '@mdi/react';
import { mdiAlertCircleOutline, mdiInboxOutline } from '@mdi/js';

/**
 * Shared loading / empty / error states.
 *
 * The mock repository adds 150-400ms of artificial latency precisely so these get
 * built and exercised — real data will not be instant either.
 */

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Alert status="error" borderRadius="md" alignItems="flex-start">
      <AlertIcon />
      <Box flex="1">
        <AlertTitle fontSize="sm">Could not load this data</AlertTitle>
        <AlertDescription fontSize="sm" display="block">
          {message}
        </AlertDescription>
      </Box>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} ml={3} flexShrink={0}>
          Try again
        </Button>
      )}
    </Alert>
  );
}

export function EmptyState({
  title,
  description,
  icon = mdiInboxOutline,
}: {
  title: string;
  description?: string;
  icon?: string;
}) {
  return (
    <Center py={12} px={6}>
      <VStack spacing={3} maxW="sm" textAlign="center">
        <Box color="chakra-subtle-text" opacity={0.6}>
          <Icon path={icon} size={1.6} />
        </Box>
        <Text fontWeight="semibold">{title}</Text>
        {description && (
          <Text fontSize="sm" color="chakra-subtle-text">
            {description}
          </Text>
        )}
      </VStack>
    </Center>
  );
}

export function InlineError({ message }: { message: string }) {
  return (
    <Stack direction="row" align="center" spacing={2} color="danger" fontSize="sm">
      <Icon path={mdiAlertCircleOutline} size={0.7} />
      <Text>{message}</Text>
    </Stack>
  );
}

export function TileSkeleton() {
  return (
    <Card variant="outline">
      <CardBody>
        <Stack spacing={3}>
          <Skeleton height="12px" width="55%" />
          <Skeleton height="30px" width="40%" />
          <Skeleton height="10px" width="70%" />
        </Stack>
      </CardBody>
    </Card>
  );
}

export function ChartSkeleton({ height = 260 }: { height?: number }) {
  return (
    <Stack spacing={3} p={1}>
      <Skeleton height="12px" width="35%" />
      <Skeleton height={`${height}px`} borderRadius="md" />
    </Stack>
  );
}

export function TableSkeleton({ rows = 8, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <Stack spacing={0} divider={<Box borderBottomWidth="1px" />}>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <Stack key={rowIndex} direction="row" spacing={6} py={3} px={4} align="center">
          {Array.from({ length: columns }).map((__, colIndex) => (
            <Skeleton
              key={colIndex}
              height="12px"
              flex={colIndex === 0 ? '0 0 130px' : 1}
              opacity={1 - rowIndex * 0.07}
            />
          ))}
        </Stack>
      ))}
    </Stack>
  );
}

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <Stack spacing={3} p={2}>
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonText key={i} noOfLines={2} spacing={2} skeletonHeight={2} opacity={1 - i * 0.1} />
      ))}
    </Stack>
  );
}
