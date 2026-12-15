"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface StoryImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function StoryImage({ src, alt, className }: StoryImageProps) {
  const normalizedSrc = src ? src.replace(/&amp;|&#38;|&#x26;/gi, "&").trim() : "";
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    const img = imgRef.current;
    if (img?.complete) {
      if (img.naturalWidth > 0) {
        setLoaded(true);
      } else {
        setFailed(true);
      }
    } else {
      setLoaded(false);
    }
  }, [normalizedSrc]);

  if (!normalizedSrc || failed) return null;

  const isGitHubOg = normalizedSrc.includes("opengraph.githubassets.com");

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
          className="absolute inset-0 bg-surface-2 pointer-events-none"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={normalizedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn(
          "relative w-full h-full block",
          isGitHubOg ? "object-contain" : "object-cover"
        )}
      />
    </div>
  );
}
