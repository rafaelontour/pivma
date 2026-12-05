import { ProcessTrackingWorkspace } from "@/components/process-tracking/process-tracking-workspace";
import type { ProcessTrackingPageProps } from "@/types/ProcessTracking";

export default async function SponsorTrackingDetailPage({
  params,
  searchParams,
}: ProcessTrackingPageProps) {
  const { processId } = await params;
  const { from } = await searchParams;
  const backHref = from === "processos-acompanhamento" ? "/processos/acompanhamento" : from === "processos" ? "/processos" : "/inicio";
  return <ProcessTrackingWorkspace backHref={backHref} processId={processId} />;
}
