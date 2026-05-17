import { AgentEditView } from "@/components/agents/agent-edit-view";

// Static export for Tauri: generate a placeholder shell; actual agent id
// is resolved at runtime via useParams() inside AgentEditView
export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function EditAgentPage() {
  return <AgentEditView />;
}
