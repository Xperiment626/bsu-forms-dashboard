'use client';

import { useState } from 'react';
import NextLink from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Container,
  Flex,
  HStack,
  Heading,
  Input,
  InputGroup,
  InputLeftElement,
  Link,
  Spacer,
  Text,
  Tooltip,
  VStack,
} from '@chakra-ui/react';
import Icon from '@mdi/react';
import { mdiAccountCircleOutline, mdiFileDocumentMultipleOutline, mdiMagnify } from '@mdi/js';
import { useMarketplaceClient } from '@/hooks/useMarketplaceClient';

const NAV = [
  { href: '/standalone', label: 'Overview' },
  { href: '/standalone/forms', label: 'Forms' },
];

function ContextStrip() {
  const { isDevMode, isLoading, appContext, user, error, retry } = useMarketplaceClient();

  if (isLoading) {
    return (
      <Text fontSize="xs" color="chakra-subtle-text">
        Connecting to Sitecore…
      </Text>
    );
  }

  if (isDevMode) {
    return (
      <Tooltip
        label={
          error
            ? `SDK handshake did not complete: ${error.message}`
            : 'No parent window detected — the app is not embedded in Sitecore.'
        }
        placement="bottom-end"
      >
        <HStack spacing={2}>
          <Badge colorScheme="orange" variant="subtle">
            Standalone dev mode
          </Badge>
          <Button size="xs" variant="ghost" onClick={retry}>
            Retry
          </Button>
        </HStack>
      </Tooltip>
    );
  }

  return (
    <HStack spacing={3} fontSize="xs" color="chakra-subtle-text">
      {appContext?.name && (
        <Tooltip label={`Installation ${appContext.installationId ?? 'unknown'}`}>
          <Text>{appContext.name}</Text>
        </Tooltip>
      )}
      {appContext?.organizationId && (
        <Badge variant="subtle" colorScheme="purple">
          org {appContext.organizationId.slice(0, 8)}
        </Badge>
      )}
      {user && (
        <HStack spacing={1}>
          <Icon path={mdiAccountCircleOutline} size={0.6} />
          <Text>{user.name}</Text>
        </HStack>
      )}
    </HStack>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState('');

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) router.push(`/standalone/search?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <Box minH="100vh" bg="chakra-body-bg">
      <Box
        as="header"
        borderBottomWidth="1px"
        bg="chakra-subtle-bg"
        position="sticky"
        top={0}
        zIndex="sticky"
      >
        <Container maxW="8xl" py={3}>
          <Flex align="center" gap={4} wrap="wrap">
            <HStack spacing={2.5}>
              <Box color="primary">
                <Icon path={mdiFileDocumentMultipleOutline} size={1} />
              </Box>
              <VStack spacing={0} align="start">
                <Heading size="sm" lineHeight="short">
                  Forms Dashboard
                </Heading>
                <Text fontSize="xs" color="chakra-subtle-text" lineHeight="short">
                  Bemidji State University
                </Text>
              </VStack>
            </HStack>

            <HStack spacing={1} ml={4}>
              {NAV.map((item) => {
                const active =
                  item.href === '/standalone'
                    ? pathname === '/standalone'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    as={NextLink}
                    href={item.href}
                    px={3}
                    py={1.5}
                    borderRadius="md"
                    fontSize="sm"
                    fontWeight={active ? 'semibold' : 'medium'}
                    color={active ? 'primary' : 'chakra-body-text'}
                    bg={active ? 'primary-subtle' : 'transparent'}
                    _hover={{ textDecoration: 'none', bg: 'blackAlpha.50' }}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </HStack>

            <Spacer />

            <Box as="form" onSubmit={submitSearch} minW={{ base: 'full', md: '260px' }}>
              <InputGroup size="sm">
                <InputLeftElement pointerEvents="none" color="chakra-subtle-text">
                  <Icon path={mdiMagnify} size={0.7} />
                </InputLeftElement>
                <Input
                  placeholder="Search forms and submissions"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  borderRadius="md"
                  aria-label="Search forms and submissions"
                />
              </InputGroup>
            </Box>

            <ContextStrip />
          </Flex>
        </Container>
      </Box>

      <Container maxW="8xl" py={5}>
        <Alert status="info" variant="subtle" borderRadius="md" mb={5} py={2}>
          <AlertIcon boxSize={4} />
          <AlertDescription fontSize="xs">
            <strong>Sample data.</strong> Every submission, name, student ID and file on this
            screen is synthetic. Emails use <code>example.edu</code>, phone numbers use the
            reserved 555-01xx range, and student IDs carry a <code>BSU-MOCK-</code> prefix.
          </AlertDescription>
        </Alert>

        {children}
      </Container>
    </Box>
  );
}
