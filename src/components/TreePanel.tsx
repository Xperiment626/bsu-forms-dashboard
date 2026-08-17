'use client';

import { useState, type MouseEvent } from 'react';
import { Badge, Box, Button, Collapse, HStack, Stack, Text } from '@chakra-ui/react';
import Icon from '@mdi/react';
import { mdiChevronDown, mdiChevronRight, mdiFolderOutline, mdiWeb } from '@mdi/js';
import type { TreeNode } from '@/data/types';
import { formatNumber } from '@/lib/format';

interface TreePanelProps {
  nodes: TreeNode[];
  selectedId: string | null;
  onSelect: (node: TreeNode | null) => void;
}

function NodeRow({
  node,
  depth,
  selectedId,
  onSelect,
}: {
  node: TreeNode;
  depth: number;
  selectedId: string | null;
  onSelect: (node: TreeNode) => void;
}) {
  const [open, setOpen] = useState(depth === 0);
  const hasChildren = (node.children?.length ?? 0) > 0;
  const isSelected = selectedId === node.id;

  return (
    <Box>
      <HStack
        spacing={1}
        pl={`${depth * 14 + 4}px`}
        pr={2}
        py={1.5}
        borderRadius="md"
        cursor="pointer"
        bg={isSelected ? 'primary-subtle' : 'transparent'}
        _hover={{ bg: isSelected ? 'primary-subtle' : 'blackAlpha.50' }}
        onClick={() => onSelect(node)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(node);
          }
        }}
      >
        <Box
          as="span"
          // `as="span"` erases Chakra's element inference, so the event is typed here.
          onClick={(e: MouseEvent<HTMLElement>) => {
            e.stopPropagation();
            if (hasChildren) setOpen((v) => !v);
          }}
          color="chakra-subtle-text"
          visibility={hasChildren ? 'visible' : 'hidden'}
          display="flex"
          aria-label={open ? 'Collapse' : 'Expand'}
        >
          <Icon path={open ? mdiChevronDown : mdiChevronRight} size={0.7} />
        </Box>

        <Box color="chakra-subtle-text" display="flex" flexShrink={0}>
          <Icon path={node.kind === 'site' ? mdiWeb : mdiFolderOutline} size={0.65} />
        </Box>

        <Text
          fontSize="sm"
          fontWeight={isSelected ? 'semibold' : 'normal'}
          noOfLines={1}
          flex="1"
          title={node.label}
        >
          {node.label}
        </Text>

        {node.unread > 0 && (
          <Badge colorScheme="orange" variant="solid" fontSize="2xs">
            {formatNumber(node.unread)}
          </Badge>
        )}
        <Text
          fontSize="xs"
          color="chakra-subtle-text"
          sx={{ fontVariantNumeric: 'tabular-nums' }}
          minW="34px"
          textAlign="right"
        >
          {formatNumber(node.count)}
        </Text>
      </HStack>

      {hasChildren && (
        <Collapse in={open} animateOpacity>
          <Stack spacing={0.5} mt={0.5}>
            {node.children!.map((child) => (
              <NodeRow
                key={child.id}
                node={child}
                depth={depth + 1}
                selectedId={selectedId}
                onSelect={onSelect}
              />
            ))}
          </Stack>
        </Collapse>
      )}
    </Box>
  );
}

export function TreePanel({ nodes, selectedId, onSelect }: TreePanelProps) {
  return (
    <Stack spacing={0.5}>
      <Button
        size="sm"
        variant={selectedId === null ? 'solid' : 'ghost'}
        colorScheme={selectedId === null ? 'primary' : 'gray'}
        justifyContent="flex-start"
        onClick={() => onSelect(null)}
        mb={1}
      >
        All forms
      </Button>

      {nodes.map((node) => (
        <NodeRow
          key={node.id}
          node={node}
          depth={0}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
    </Stack>
  );
}
