import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { type Placement } from "@/lib/editions";

export function SponsorSlot({
  placement,
  preview = false,
  top = false,
  example = false,
}: {
  placement?: Placement;
  preview?: boolean;
  top?: boolean;
  example?: boolean;
}) {
  return (
    <aside
      id={preview ? undefined : top ? "title-sponsorship" : "sponsorship"}
      className="sponsor-slot"
      data-position={top ? "title" : "featured"}
    >
      <div>
        {example && "Example · "}
        {placement ? (top ? "In partnership with" : "Sponsored by") : "Sponsorship"}
        {placement && <b> {placement.company}</b>}
      </div>
      {placement ? (
        <>
          {placement.headline && <h3>{placement.headline}</h3>}
          <p>{placement.copy}</p>
          {preview ? (
            <span>{placement.label}&nbsp;<ArrowUpRight aria-hidden="true" size={16} className="inline-block shrink-0 align-[-0.15em]" /></span>
          ) : (
            <a href={placement.url} rel="sponsored">
              {placement.label}&nbsp;<ArrowUpRight aria-hidden="true" size={16} className="inline-block shrink-0 align-[-0.15em]" />
            </a>
          )}
        </>
      ) : (
        <>
          <h3>Share your tool with our readers</h3>
          <p>
            Reach developers in The Friday Merge. We feature at most two sponsors per issue and
            choose editorial picks independently.
          </p>
          <Link href="/sponsor">Preview a sponsorship&nbsp;<ArrowRight aria-hidden="true" size={16} className="inline-block shrink-0 align-[-0.15em]" /></Link>
        </>
      )}
    </aside>
  );
}
