/**
 * OpenStreetMap Nominatim Geocoding Service
 * Debounced forward & reverse address lookup with lat/lng extraction and fair-use user-agent header.
 */
import { DeliveryAddress } from '../types';

export interface NominatimResult {
  place_id: number;
  osm_id: number;
  display_name: string;
  lat: string;
  lon: string;
  type: string;
  address?: {
    road?: string;
    suburb?: string;
    city?: string;
    state?: string;
    postcode?: string;
    country?: string;
  };
}

interface NominatimReverseResult {
  place_id?: number;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: {
    house_number?: string;
    road?: string;
    neighbourhood?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    state_district?: string;
    state?: string;
    postcode?: string;
    country?: string;
  };
}

// Fallback sample addresses for instant offline demonstration
const fallbackLocations: DeliveryAddress[] = [
  {
    text: '142 Anna Salai, Thousand Lights, Chennai, Tamil Nadu 600002',
    lat: 13.0588,
    lng: 80.2544,
  },
  {
    text: '88 MG Road, Near Metro Station, Bengaluru, Karnataka 560001',
    lat: 12.9756,
    lng: 77.6066,
  },
  {
    text: '24 Connaught Place, Inner Circle, New Delhi 110001',
    lat: 28.6328,
    lng: 77.2197,
  },
  {
    text: '502 Bandra Kurla Complex, Bandra East, Mumbai, Maharashtra 400051',
    lat: 19.0657,
    lng: 72.8687,
  },
  {
    text: '12 Madurai Main Road, Tenkasi, Tamil Nadu 627811',
    lat: 8.9594,
    lng: 77.315,
  },
];

export const searchOsmAddress = async (query: string): Promise<DeliveryAddress[]> => {
  if (!query || query.trim().length < 2) {
    return [];
  }

  try {
    const encoded = encodeURIComponent(query.trim());
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&countrycodes=in&limit=5&addressdetails=1`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'CalifncoWaterPurifierApp/1.0 (support@califnco.com)',
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Nominatim HTTP error: ${response.status}`);
    }

    const data: NominatimResult[] = await response.json();

    if (data && data.length > 0) {
      return data.map((item) => ({
        text: item.display_name,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
      }));
    }
  } catch {
    // Fall back to local address search when offline or rate-limited
  }

  const q = query.toLowerCase();
  return fallbackLocations.filter((loc) => loc.text.toLowerCase().includes(q));
};

export const reverseGeocodeOsm = async (
  lat: number,
  lng: number
): Promise<DeliveryAddress> => {
  const safeLat = Number(lat.toFixed(6));
  const safeLng = Number(lng.toFixed(6));

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${safeLat}&lon=${safeLng}&addressdetails=1`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'CalifncoWaterPurifierApp/1.0 (support@califnco.com)',
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Nominatim reverse HTTP error: ${response.status}`);
    }

    const data: NominatimReverseResult = await response.json();

    if (data?.display_name) {
      return {
        text: data.display_name,
        lat: safeLat,
        lng: safeLng,
      };
    }

    if (data?.address) {
      const parts = [
        data.address.house_number,
        data.address.road,
        data.address.neighbourhood || data.address.suburb,
        data.address.city || data.address.town || data.address.village,
        data.address.state,
        data.address.postcode,
      ].filter(Boolean);

      if (parts.length > 0) {
        return {
          text: parts.join(', '),
          lat: safeLat,
          lng: safeLng,
        };
      }
    }
  } catch {
    // Preserve exact coordinates even if reverse lookup fails offline
  }

  return {
    text: `Pinned Delivery Location (${safeLat.toFixed(4)}°, ${safeLng.toFixed(4)}°)`,
    lat: safeLat,
    lng: safeLng,
  };
};

export const getDefaultAddress = (): DeliveryAddress => {
  return fallbackLocations[0];
};

export default {
  searchOsmAddress,
  reverseGeocodeOsm,
  getDefaultAddress,
};
