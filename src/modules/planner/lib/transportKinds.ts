import type { TransportKind } from "@/features/activity/types";
import { Bus, Car, Plane, Ship, TrainFront } from "@/ui/components/display";

export const TRANSPORT_ICONS = {
  flight: Plane,
  train: TrainFront,
  bus: Bus,
  car: Car,
  boat: Ship,
} as const satisfies Record<TransportKind, unknown>;
