import type { Edition, Placement } from "./editions";
import type { SponsorPackage } from "./sponsorship";

export type SponsorView = SponsorPackage["id"] | "all";

export function previewIssue(issue: Edition, view: SponsorView): Edition {
  const exclusive = view === "exclusive";
  const title: Placement = {
    company: "Trace Studio",
    headline: "Which step made your agent slow?",
    logo: "/dispatch/trace-studio.png",
    banner: "/dispatch/trace-banner.png",
    copy: "Replay a run from the first prompt to the last click.",
    bullets: [
      "Line up model calls and browser waits on one timeline.",
      "Step through each screenshot to find the stall.",
      "Compare two runs before changing the model.",
    ],
    label: exclusive ? "Explore the exclusive plan" : "Explore the title placement",
    url: "/sponsor?plan=" + (exclusive ? "exclusive" : "title") + "#campaign",
  };
  const featured: Placement = {
    company: exclusive ? title.company : "Runtime Lab",
    headline: exclusive
      ? "Bring a slow run to the workshop"
      : "What happens when a pod runs out of memory?",
    copy: exclusive
      ? "Follow a trace through a checkout flow and find the repeated browser calls. Then rerun the same task to see how much time you saved."
      : "In this hands-on Kubernetes lab, trigger a memory spike, inspect the container’s last state and rerun the workload with a new limit.",
    label: exclusive ? "Explore the exclusive plan" : "Explore the featured placement",
    url: "/sponsor?plan=" + (exclusive ? "exclusive" : "featured") + "#campaign",
  };
  // Keep mock campaigns out of the published edition, desk and delivery queue.
  return {
    ...issue,
    sample: true,
    sponsorPreview: view,
    titleSponsor: view === "featured" ? undefined : title,
    sponsor: view === "title" ? undefined : featured,
  };
}
