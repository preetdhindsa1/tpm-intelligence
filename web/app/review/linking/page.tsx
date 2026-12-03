import { LinkingLabeler } from "@/components/review/LinkingLabeler";
import { loadLinkingCasesCsv } from "@/lib/linking-source";

export const dynamic = "force-dynamic";

export default function LinkingReviewPage() {
  const { csv, source } = loadLinkingCasesCsv();
  return <LinkingLabeler initialCsv={csv} source={source} />;
}
