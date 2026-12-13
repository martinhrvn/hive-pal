export interface MapApiary {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  hiveCount?: number;
  location?: string | null;
  country?: string | null;
  ownerName?: string | null;
  ownerEmail?: string | null;
  /** Owner's user id, for the link in the popup. */
  userId?: string | null;
}
