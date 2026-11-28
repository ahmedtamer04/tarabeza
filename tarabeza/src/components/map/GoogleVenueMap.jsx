'use client';
// ---------------------------------------------------------------------------------------------
// Google Maps adapter (NOT enabled by default - the app ships with Leaflet/OpenStreetMap, which
// needs no key). To switch later:
//   1. Get a Maps JavaScript API key and set  NEXT_PUBLIC_GOOGLE_MAPS_KEY  and
//      NEXT_PUBLIC_MAP_PROVIDER=google  in your environment.
//   2. Implement this component with the SAME props as LeafletVenueMap (see ./index.jsx for the
//      contract): render the venues as markers, call onSelect(id|null) when a marker/map is
//      clicked, call onUserMove({south,west,north,east}) only when the *user* pans/zooms, and fit
//      the map to the venues whenever `fitKey` changes.
//   3. Do the same for GoogleLocationPicker.jsx (used by the venue form).
// Nothing else in the app talks to the map library directly.
// ---------------------------------------------------------------------------------------------
export default function GoogleVenueMap() {
  return (
    <div className="empty" style={{ height: '100%' }}>
      Google Maps adapter is not implemented yet. See src/components/map/GoogleVenueMap.jsx.
    </div>
  );
}
