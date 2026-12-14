"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";

interface StoryImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function StoryImage({ src, alt, className }: StoryImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!src || failed) return null;

  const isGitHubOg = src.includes("opengraph.githubassets.com");

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-md border border-line",
        isGitHubOg ? "bg-white" : "bg-surface-2",
        className
      )}
    >
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-surface-2"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn(
          "w-full h-full block transition-opacity duration-200",
          isGitHubOg ? "object-contain" : "object-cover",
          loaded ? "opacity-100" : "opacity-0"
        )}
      />
    </div>
  );
}
