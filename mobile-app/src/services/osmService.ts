/**
 * OpenStreetMap Nominatim Geocoding Service
 * Debounced forward & reverse address lookup with lat/lng extraction and AsyncStorage persistence
 * for the user's confirmed delivery address. Zero hardcoded/sample addresses.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeliveryAddress } from '../types';

const SAVED_ADDRESS_KEY = '@califnco_saved_delivery_address_v1';

// Default map viewport coordinates (Chennai) when no address is pinned yet
export const DEFAULT_MAP_CENTER = {
  lat: 13.0827,
  lng: 80.2707,
};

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

export const getEmptyAddress = (): DeliveryAddress => ({
  text: '',
  lat: DEFAULT_MAP_CENTER.lat,
  lng: DEFAULT_MAP_CENTER.lng,
});

export const getSavedDeliveryAddress = async (): Promise<DeliveryAddress | null> => {
  try {
    const raw = await AsyncStorage.getItem(SAVED_ADDRESS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.text === 'string' &&
      parsed.text.trim().length > 0 &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number'
    ) {
      return parsed as DeliveryAddress;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
};

export const saveDeliveryAddress = async (address: DeliveryAddress): Promise<void> => {
  if (!address?.text?.trim()) return;
  try {
    await AsyncStorage.setItem(SAVED_ADDRESS_KEY, JSON.stringify(address));
  } catch {
    // Ignore storage errors
  }
};

export const searchOsmAddress = async (query: string): Promise<DeliveryAddress[]> => {
  if (!query || query.trim().length < 2) {
    return [];
  }

  try {
    const encoded = encodeURIComponent(query.trim());
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&countrycodes=in&limit=5&addressdetails=1`;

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
      throw new Error(`Nominatim HTTP error: ${response.status}`);
    }

    const data: NominatimResult[] = await response.json();

    if (Array.isArray(data) && data.length > 0) {
      return data.map((item) => ({
        text: item.display_name,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
      }));
    }
  } catch {
    // Return empty results on network failure instead of fake sample addresses
  }

  return [];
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
    text: `Pinned Location (${safeLat.toFixed(4)}°, ${safeLng.toFixed(4)}°)`,
    lat: safeLat,
    lng: safeLng,
  };
};

export default {
  DEFAULT_MAP_CENTER,
  getEmptyAddress,
  getSavedDeliveryAddress,
  saveDeliveryAddress,
  searchOsmAddress,
  reverseGeocodeOsm,
};
