import { CATEGORIES } from "@/lib/constants";
import type { StoryCategory } from "@/types";
import { Bookmark } from "lucide-react";

type Topic = StoryCategory | "All" | "My Topics";

export function TopicRail({
  topic,
  onSelect,
  personal = false,
}: {
  topic: Topic;
  onSelect: (topic: Topic) => void;
  personal?: boolean;
}) {
  const choices: Topic[] = ["All", ...CATEGORIES];
  if (personal) choices.push("My Topics");
  return (
    <div className="topic-rail no-scrollbar" role="group" aria-label="Filter by topic">
      {choices.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={topic === name}
          onClick={(event) => {
            onSelect(name);
            event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
          }}
        >
          {name === "My Topics" && <Bookmark size={13} aria-hidden="true" />}
          {name === "All" ? "All topics" : name}
        </button>
      ))}
    </div>
  );
}
