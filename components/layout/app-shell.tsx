"use client";
import { Box } from "@mantine/core";
import { AppSidebar } from "./app-sidebar";
import { TopBar } from "./topbar";

interface AppShellProps {
  breadcrumbs: { label: string; href?: string }[];
  children: React.ReactNode;
}

export function AppShell({ breadcrumbs, children }: AppShellProps) {
  return (
    <Box style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      <AppSidebar />
      <Box style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <TopBar breadcrumbs={breadcrumbs} />
        <Box style={{ flex: 1, overflowY: "auto", padding: "16px 32px 32px 32px" }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}
