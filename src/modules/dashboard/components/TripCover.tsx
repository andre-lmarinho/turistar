const DEFAULT_COVER_IMAGE =
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=60";

/** Fills its container with the trip photo. It grows while the pointer is over the parent `group`. */
export function TripCover({ image }: { image: string | null }) {
  const url = (image ?? DEFAULT_COVER_IMAGE).replace(/[\\"]/g, "\\$&");

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 bg-cover bg-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
      style={{ backgroundImage: `url("${url}")` }}
    />
  );
}
