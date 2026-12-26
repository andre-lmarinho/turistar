import Image from "next/image";
import { useState } from "react";

import { MapPin } from "@/ui/components/display";

type PlacePhotoProps = { src?: string; unoptimized?: boolean };

/** The small picture of a place, or a pin while there is none. */
export function PlacePhoto({ src, unoptimized }: PlacePhotoProps) {
  return (
    <span
      aria-hidden="true"
      className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted">
      <MapPin className="col-start-1 row-start-1 size-4 text-muted-foreground" />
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
