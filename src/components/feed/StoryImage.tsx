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

  if (!src || failed) return null;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-md border border-line bg-surface-2",
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover block"
      />
    </div>
  );
}
