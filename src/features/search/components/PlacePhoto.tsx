import Image from "next/image";
import { useState } from "react";

import { MapPin } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";

type PlacePhotoProps = { src?: string; unoptimized?: boolean };

/** The small picture of a place, or an icon while there is none. */
export function PlacePhoto({
  src,
  unoptimized,
  icon: Icon = MapPin,
  className,
}: PlacePhotoProps & { icon?: typeof MapPin; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted",
        className
      )}>
      <Icon className="col-start-1 row-start-1 size-4 text-muted-foreground" />
      {src && <Photo key={src} src={src} unoptimized={unoptimized} />}
    </span>
  );
}

function Photo({ src, unoptimized }: PlacePhotoProps & { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <Image
      src={src}
      alt=""
      width={80}
      height={80}
      unoptimized={unoptimized}
      className="col-start-1 row-start-1 size-full object-cover"
      onError={() => setFailed(true)}
    />
  );
}
