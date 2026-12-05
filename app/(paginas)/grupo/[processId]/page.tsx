import { ProcessTrackingWorkspace } from "@/components/process-tracking/process-tracking-workspace";
import type { GroupProcessDetailPageProps } from "@/types/ParticipacaoProcesso";

export default async function GroupProcessPage({ params }: GroupProcessDetailPageProps) {
  const { processId } = await params;
  return <ProcessTrackingWorkspace backHref="/grupo" processId={processId} />;
}
