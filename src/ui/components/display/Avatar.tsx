"use client";

import Image from "next/image";
import { useState } from "react";

import { cn } from "@/ui/utils/cn";

type AvatarProps = {
  displayName: string | null;
  photoUrl?: string | null;
  size?: "sm" | "md" | "lg";
};

/** The photo of a person, or the first letter of the name while there is none. */
export function Avatar({ displayName, photoUrl, size = "md" }: AvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initial = displayName?.trim().charAt(0)?.toUpperCase() || "T";

  return (
    <span
      className={cn(
        "shrink-0 overflow-hidden bg-muted-foreground text-muted inline-flex items-center justify-center rounded-full font-semibold",
        { sm: "size-6 text-xs", md: "size-9 text-base", lg: "size-16 text-2xl" }[size]
      )}>
      {photoUrl && photoUrl !== failedUrl ? (
        <Image
          src={photoUrl}
          alt=""
          width={36}
          height={36}
          unoptimized
          className="size-full object-cover"
          onError={() => setFailedUrl(photoUrl)}
        />
      ) : (
        initial
      )}
    </span>
  );
}
