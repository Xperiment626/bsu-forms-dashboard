import {
  Alert,
  AlertDescription,
  AlertIcon,
  Box,
  Card,
  CardBody,
  Code,
  Container,
  Heading,
  Link,
  Stack,
  Text,
} from '@chakra-ui/react';

/**
 * Not an extension point — just a signpost for anyone who opens the deployment URL
 * directly. Sitecore always loads a specific route, never this one.
 *
 * Kept as a Server Component, so the links below are plain anchors rather than
 * `as={NextLink}`: passing a component from a Server Component into a Client
 * Component (Chakra's Link) is not allowed under React Server Components. A full
 * navigation is the right behaviour for a signpost page anyway.
 */
export default function HomePage() {
  return (
    <Container maxW="2xl" py={16}>
      <Stack spacing={6}>
        <Box>
          <Heading size="lg" mb={2}>
            BSU Forms Dashboard
          </Heading>
          <Text color="chakra-subtle-text">
            A Sitecore Marketplace app, running on mock data. Sitecore loads one of the two
            routes below inside an iframe — this page is only here as a signpost.
          </Text>
        </Box>

        <Alert status="warning" borderRadius="md" alignItems="flex-start">
          <AlertIcon />
          <AlertDescription fontSize="sm">
            Opened directly in a browser tab, there is no parent window, so the Marketplace SDK
            handshake cannot complete. Both routes still work — they fall back to
            <strong> standalone dev mode</strong> with substituted context.
          </AlertDescription>
        </Alert>

        <Card variant="outline">
          <CardBody>
            <Stack spacing={4}>
              <Box>
                <Link href="/standalone" fontWeight="semibold">
                  /standalone
                </Link>
                <Text fontSize="sm" color="chakra-subtle-text">
                  The full dashboard. Register this as the route URL for the{' '}
                  <Code fontSize="xs">Standalone</Code> extension point.
                </Text>
              </Box>
              <Box>
                <Link href="/dashboard-widget" fontWeight="semibold">
                  /dashboard-widget
                </Link>
                <Text fontSize="sm" color="chakra-subtle-text">
                  The compact tile. Register this as the route URL for the{' '}
                  <Code fontSize="xs">Dashboard widget</Code> extension point.
                </Text>
              </Box>
            </Stack>
          </CardBody>
        </Card>
      </Stack>
    </Container>
  );
}
