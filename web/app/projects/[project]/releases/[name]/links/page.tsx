import Link from "next/link";
import { LinkQueue } from "@/components/LinkQueue";
import { programTitle } from "@/lib/names";
import { releaseFromParams } from "@/lib/release-page";

export const dynamic = "force-dynamic";

export default async function LinksPage({ params }: { params: Promise<{ project: string; name: string }> }) {
  const release = await releaseFromParams(params);
  const name = release.name;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Link review · {programTitle(release.display_name || release.project, name, release.has_lab)}</h1>
          <p className="text-sm text-slate-600">
            AI suggests which feature an unlinked pull request is work for. A suggestion never counts in the facts or the
            forecast until you confirm it here.
          </p>
        </div>
        <Link
          href="/review/linking"
          className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-action hover:bg-slate-50"
        >
          Label the 70 eval linking cases
        </Link>
      </div>
      <LinkQueue release={name} />
    </div>
  );
}
