import { expect, it } from "vitest";
import { directionsUrl } from "./directions";

const activity = { id: "museum", title: "Museum" };

it("goes to the exact point, or to the address when there is no point", () => {
  const address = "Rua Áurea 10 & 12, Lisbon";
  const destination = (url: string | null) => url && new URL(url).searchParams.get("destination");
  expect(destination(directionsUrl({ ...activity, address, latitude: 0, longitude: -9.1 }))).toBe("0,-9.1");
  expect(destination(directionsUrl({ ...activity, address }))).toBe(address);
  expect(directionsUrl(activity)).toBeNull();
});
