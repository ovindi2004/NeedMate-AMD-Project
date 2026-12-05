import type { LocationGeocodedAddress } from 'expo-location';

export interface PickedLocation {
  address: string;
  latitude: number;
  longitude: number;
}

let pendingPickedLocation: PickedLocation | null = null;

export const setPickedLocation = (location: PickedLocation) => {
  pendingPickedLocation = location;
};

export const consumePickedLocation = (): PickedLocation | null => {
  const value = pendingPickedLocation;
  pendingPickedLocation = null;
  return value;
};

export const formatCoordinates = (
  latitude: number,
  longitude: number
): string => `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

export const formatReadableAddress = (
  place: LocationGeocodedAddress | undefined,
  latitude: number,
  longitude: number
): string => {
  if (!place) {
    return formatCoordinates(latitude, longitude);
  }

  const streetLine = [place.streetNumber, place.street]
    .filter(Boolean)
    .join(' ')
    .trim();

  const rawParts = [
    streetLine || place.name,
    place.district,
    place.city || place.subregion,
    place.region,
    place.country,
  ];

  const uniqueParts: string[] = [];
  for (const rawPart of rawParts) {
    const part = rawPart?.trim();
    if (!part) continue;
    const lower = part.toLowerCase();
    const alreadyIncluded = uniqueParts.some(
      (existing) =>
        existing.toLowerCase() === lower ||
        existing.toLowerCase().includes(lower) ||
        lower.includes(existing.toLowerCase())
    );
    if (!alreadyIncluded) {
      uniqueParts.push(part);
    }
  }

  if (uniqueParts.length === 0) {
    return place.formattedAddress?.trim() || formatCoordinates(latitude, longitude);
  }

  return uniqueParts.join(', ');
};
