import { AgentDetailView } from "@/components/agents/agent-detail-view";

// Static export for Tauri: generate a placeholder shell; actual agent id
// is resolved at runtime via useParams() inside AgentDetailView
export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function AgentDetailPage() {
  return <AgentDetailView />;
}
