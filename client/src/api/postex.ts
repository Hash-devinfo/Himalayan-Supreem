import { api } from './client';

// PostEx courier integration (server: /api/admin/integrations/postex)
const BASE = '/admin/integrations/postex';

export type PostexMode = 'live' | 'uat'; // uat = PostEx test server, nothing real is booked

export interface PostexStatus {
  configured: boolean; // POSTEX_TOKEN is in the server .env
  mode: PostexMode;
  pickupAddressCode: string | null;
  returnAddressCode: string | null; // null = PostEx's default return address
  citiesServed: number;
  citiesChecked: number;
  lastCall: { action: string; status: 'success' | 'failed'; at: string; error?: string } | null;
  readyToBook: boolean;
}

export interface PostexAddress {
  addressCode: string;
  addressType: string;
  cityName: string;
  address: string;
  contactPersonName?: string;
}

export interface PostexCheckResult {
  success: true;
  ok: true;
  mode: PostexMode;
  cities: { total: number; delivery: number; pickup: number };
  addresses: PostexAddress[];
}

export interface PostexSettingsUpdate {
  pickupAddressCode?: string;
  returnAddressCode?: string | null;
}

export interface CitySyncResult {
  success: true;
  postexDeliveryCities: number;
  ourCities: number;
  served: number;
  notServed: string[]; // our cities PostEx does not deliver to, or spells differently
  notInOurList: string[]; // PostEx cities not matched to any of ours
}

export interface UnmatchedCity {
  id: string;
  name: string;
  province: string;
  suggestions: { postexCityName: string; score: number }[]; // closest PostEx spellings, best first
}

export interface CityMatchResult {
  success: true;
  city: { id: string; name: string; postex?: { name?: string; delivers: boolean; manual: boolean; checkedAt?: string } };
}

export const postexApi = {
  status: () => api.get<{ success: true; postex: PostexStatus }>(BASE),
  // Reads only: creates nothing at PostEx, safe with a live token
  check: () => api.post<PostexCheckResult>(`${BASE}/check`),
  updateSettings: (body: PostexSettingsUpdate) =>
    api.patch<{ success: true; postex: { pickupAddressCode: string | null; returnAddressCode: string | null } }>(`${BASE}/settings`, body),

  // Matches every city in your list to PostEx's delivery cities by name (hand matches are kept)
  syncCities: () => api.post<CitySyncResult>(`${BASE}/sync-cities`),
  citySuggestions: () =>
    api.get<{ success: true; unmatched: number; withSuggestions: number; cities: UnmatchedCity[] }>(`${BASE}/city-suggestions`),
  // postexCityName null = undo a hand match (the next sync decides again)
  matchCity: (cityId: string, postexCityName: string | null) =>
    api.patch<CityMatchResult>(`${BASE}/cities/${encodeURIComponent(cityId)}`, { postexCityName }),
};
