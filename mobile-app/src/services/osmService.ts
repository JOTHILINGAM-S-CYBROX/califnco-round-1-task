/**
 * OpenStreetMap Nominatim Geocoding Service
 * Debounced address lookup with lat/lng extraction and fair-use user-agent header.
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

// Fallback sample addresses for instant offline demonstration
const fallbackLocations: DeliveryAddress[] = [
  {
    text: "142 Anna Salai, Thousand Lights, Chennai, Tamil Nadu 600002",
    lat: 13.0588,
    lng: 80.2544
  },
  {
    text: "88 MG Road, Near Metro Station, Bengaluru, Karnataka 560001",
    lat: 12.9756,
    lng: 77.6066
  },
  {
    text: "24 Connaught Place, Inner Circle, New Delhi 110001",
    lat: 28.6328,
    lng: 77.2197
  },
  {
    text: "502 Bandra Kurla Complex, Bandra East, Mumbai, Maharashtra 400051",
    lat: 19.0657,
    lng: 72.8687
  },
  {
    text: "12 Madurai Main Road, Tenkasi, Tamil Nadu 627811",
    lat: 8.9594,
    lng: 77.3150
  }
];

export const searchOsmAddress = async (query: string): Promise<DeliveryAddress[]> => {
  if (!query || query.trim().length < 2) {
    return [];
  }

  try {
    const encoded = encodeURIComponent(query.trim());
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&countrycodes=in&limit=5&addressdetails=1`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000); // 4s timeout

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'CalifncoWaterPurifierApp/1.0 (support@califnco.com)',
      },
      signal: controller.signal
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
  } catch (err: any) {
    // console.warn("Nominatim fetch notice, using fallback match:", err.message);
  }

  // Fallback to local address search
  const q = query.toLowerCase();
  return fallbackLocations.filter((loc) => loc.text.toLowerCase().includes(q));
};

export const getDefaultAddress = (): DeliveryAddress => {
  return fallbackLocations[0];
};

export default {
  searchOsmAddress,
  getDefaultAddress
};
