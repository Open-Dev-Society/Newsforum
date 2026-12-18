import type { StoryRecord } from "@/types";
import { cn } from "@/lib/utils";
import { Mark } from "./Marks";
import { StoryImage } from "./StoryImage";

const covers = {
  AI: "ai",
  Tech: "chip",
  Dev: "code",
  Science: "earth",
  Markets: "market",
  Startups: "tower",
};

function coverFor(story: StoryRecord) {
  const { title, category, sourceName } = story;
  if (sourceName === "Spaceflight News")
    return /launch|rocket|starship/i.test(title) ? "rocket" : "earth";
  if (/deepseek|gemini|neural|language model/i.test(title)) return "chip";
  if (/chip|silicon|semiconductor/i.test(title)) return "chip";
  if (/macbook|laptop/i.test(title)) return "laptop";
  if (/infra|database|server/i.test(title)) return "servers";
  if (sourceName === "Hugging Face Papers") return "neural";
  return covers[category];
}

export function StoryCover({ story, className }: { story: StoryRecord; className?: string }) {
  const { imageUrl, sourceName } = story;
  const frame = cn(
    "relative overflow-hidden rounded-[10px] bg-surface-2 bg-cover bg-center ring-1 ring-inset ring-ink/5",
    className,
  );
  if (sourceName === "GitHub Trending") {
    const owner = story.sourceUrl.match(/^https:\/\/github\.com\/([\w-]+)\//)?.[1];
    const tints = ["#d3e4fb", "#cdd6e9", "#d6d5f6", "#ffdbcb", "#bde6d9"];
    const tint = tints[story.id % tints.length];
    return (
      <div
        aria-hidden
        className={cn(frame, "grid place-items-center")}
        style={{ background: "linear-gradient(135deg, " + tint + ", #fafafa)" }}
      >
        <Mark name="github" className="absolute size-[48%] text-slate-800" />
        {owner && (
          <StoryImage
            overlay
            src={"https://github.com/" + owner + ".png?size=160"}
            alt=""
            className="aspect-square h-[58%] rounded-full border-0"
          />
        )}
      </div>
    );
  }
  return (
    <div
      aria-hidden
      className={frame}
      style={{ backgroundImage: "url(/covers/" + coverFor(story) + ".webp)" }}
    >
      {imageUrl && !imageUrl.includes("opengraph.githubassets.com") && (
        <StoryImage
          overlay
          src={imageUrl.replaceAll("&amp;", "&")}
          alt=""
          className="size-full rounded-none border-0"
        />
      )}
    </div>
  );
}
