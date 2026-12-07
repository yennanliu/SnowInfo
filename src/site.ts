/** Where the site is published (GitHub Pages); link previews need absolute URLs. */
export const SITE_URL = 'https://yennj12.js.org/SnowInfo/';
/** Same as <title> in index.html. */
export const SITE_TITLE = 'SnowInfo — Japan Ski Resorts';

/** The share page for a resort (dist/resort/<id>/), which carries its own link preview. */
export const resortShareUrl = (id: string, base = SITE_URL): string => new URL(`resort/${id}/`, base).href;
