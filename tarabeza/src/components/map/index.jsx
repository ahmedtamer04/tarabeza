'use client';
// ------------------------------------------------------------------------------------------
// MAP ADAPTER - the only place that chooses a map library.
//
// <VenueMap
//   venues      = [{ id, lat, lng, name, rating, price_level, featured }]
//   selectedId  = number | null
//   onSelect    = (id | null) => void              // pin tapped / map background tapped
//   userLocation= { lat, lng } | null              // blue "you are here" dot
//   focus       = { lat, lng, zoom, key } | null   // move here when `key` changes
//   fitKey      = string                           // refit to all venues when this changes
//   onUserMove  = ({ south, west, north, east }) => void   // only for user-initiated pan/zoom
// />
//
// <LocationPicker lat lng center={{lat,lng,zoom}} onChange={(lat,lng)=>void} height />
//
// Set NEXT_PUBLIC_MAP_PROVIDER=google to use the Google adapters (once implemented).
// ------------------------------------------------------------------------------------------
import dynamic from 'next/dynamic';

const google = process.env.NEXT_PUBLIC_MAP_PROVIDER === 'google';
const Loading = () => <div className="skeleton" style={{ width: '100%', height: '100%', minHeight: 300, borderRadius: 0 }} />;

export const VenueMap = dynamic(() => (google ? import('./GoogleVenueMap') : import('./LeafletVenueMap')), { ssr: false, loading: Loading });
export const LocationPicker = dynamic(() => (google ? import('./GoogleLocationPicker') : import('./LeafletLocationPicker')), { ssr: false, loading: Loading });
