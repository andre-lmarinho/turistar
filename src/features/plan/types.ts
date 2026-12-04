export type TripUpdate = {
  planId: string;
  title?: string;
  description?: string | null;
  destination?: {
    name: string;
    latitude?: number;
    longitude?: number;
    country?: string;
  };
};
