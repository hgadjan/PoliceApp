"use client";
import { Box, Group, Text } from "@mantine/core";

interface PageHeaderProps {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <Group justify="space-between" align="flex-end" mb="lg">
      <Box>
        <Text size="26px" fw={700} c="#0f172a" lh={1} style={{ letterSpacing: "-0.02em" }}>
          {title}
        </Text>
        {description && <Text size="sm" c="#64748b" mt={6}>{description}</Text>}
      </Box>
      {actions && <Group gap="sm">{actions}</Group>}
    </Group>
  );
}
