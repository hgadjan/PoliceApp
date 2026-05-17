// Layout for the [id] dynamic segment
// generateStaticParams here covers all child routes (page, modifier/page)
export function generateStaticParams() {
  // No pre-rendered agents — routing is resolved at runtime in the Tauri app
  return [];
}

export default function AgentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
