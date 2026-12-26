"use client";

import Image from "next/image";
import { useState } from "react";

type AvatarProps = {
  displayName: string | null;
  photoUrl?: string | null;
};

/** The photo of a person, or the first letter of the name while there is none. */
export function Avatar({ displayName, photoUrl }: AvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initial = displayName?.trim().charAt(0)?.toUpperCase() || "T";

  return (
    <span className="size-9 shrink-0 overflow-hidden text-base bg-muted-foreground text-muted inline-flex items-center justify-center rounded-full font-semibold">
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
