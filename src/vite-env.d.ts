/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Google Maps Platform key with the Map Tiles API enabled; restrict it to the site's URL. Optional. */
  readonly VITE_GOOGLE_MAPS_KEY?: string;
}
