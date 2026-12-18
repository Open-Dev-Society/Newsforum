import Image from "next/image";
import type { ReactNode } from "react";

export function CommunityHeader({
  title,
  children,
  section,
}: {
  title: string;
  children: ReactNode;
  section?: "feed" | "forum";
}) {
  return (
    <header className={section ? "community-header section-masthead" : "community-header"}>
      <div className="shell">
        <div>
          <h1>
            {title}
            <span>.</span>
          </h1>
          {section && (
            <p className="desk-description">
              {section === "feed"
                ? "Tech news, research, and open-source releases."
                : "Ask a question, share a project, or help a fellow developer."}
            </p>
          )}
          <div className="community-controls">{children}</div>
        </div>
        <Image
          priority
          src={section ? "/dispatch/" + section + "-bay.svg" : "/dispatch/bay.svg"}
          alt=""
          width={540}
          height={160}
        />
      </div>
    </header>
  );
}
