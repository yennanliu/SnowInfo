#!/usr/bin/env node
// Draws the maps for a trip plan: one image per map in a JSON spec, with walk or drive
// routes from OpenStreetMap routing and labelled markers. Usage:
//
//   node scripts/plan-maps.mjs maps.json out-dir/
//
// maps.json is a list of maps:
//   [{ "name": "h01", "w": 900, "h": 520,            // image name and size in CSS pixels
//      "pad": 0.18, "maxZoom": 16,                   // optional framing
//      "lines": [{ "id": "bus", "prof": "foot",      // "foot" or "car": routed by routing.openstreetmap.de;
//                  "pts": [[43.06, 141.35], [43.07, 141.35]],   //  leave prof out to draw pts as they are
//                  "color": "#d33", "w": 5, "dash": "2 9" }],
//      "markers": [{ "lat": 43.06, "lon": 141.35, "label": "Hotel", "color": "#f59e0b",
//                    "r": 7, "anchor": [-10, 12] }] }]
//
// It prints the routed distance (m) and walk/drive time (min) of every routed line, so the
// plan can quote them. Routes are cached in out-dir/.routes.json; requests are spaced 1.1 s
// apart. Needs Playwright (run from a checkout with node_modules, such as this repository).
// Base map and routes: OpenStreetMap, credited on every image. Draw a few maps per plan,
// not hundreds: the OSM tile servers are for light use.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const [specPath, outDir] = process.argv.slice(2);
if (!specPath || !outDir) {
  console.error('usage: node scripts/plan-maps.mjs maps.json out-dir/');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
const require = createRequire(resolve('package.json'));
const { chromium } = require('playwright');

const cachePath = join(outDir, '.routes.json');
const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : {};
async function route(prof, pts) {
  const key = `${prof}:${pts.map((p) => p.join(',')).join(';')}`;
  if (!cache[key]) {
    const url = `https://routing.openstreetmap.de/routed-${prof}/route/v1/driving/${pts.map(([lat, lon]) => `${lon},${lat}`).join(';')}?overview=full&geometries=geojson`;
    const res = await fetch(url, { headers: { 'User-Agent': 'snowinfo-trip-plan-maps/1.0' } });
    const j = await res.json();
    if (j.code !== 'Ok') throw new Error(`${key}: ${j.code}`);
    const r = j.routes[0];
    cache[key] = { m: Math.round(r.distance), s: Math.round(r.duration), c: r.geometry.coordinates.map(([x, y]) => [y, x]) };
    writeFileSync(cachePath, JSON.stringify(cache));
    await new Promise((ok) => setTimeout(ok, 1100));
  }
  return cache[key];
}

const page = (m, data) => `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;width:${m.w ?? 900}px;height:${m.h ?? 520}px;font-family:"PingFang TC","Noto Sans TC",sans-serif}
.lb{background:#fff;border:1.5px solid #333;border-radius:4px;padding:2px 6px;font-size:13px;font-weight:600;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.leaflet-control-attribution{font-size:10px}</style></head><body><div id="m"></div><script>
const D=${JSON.stringify(data)};
const map=L.map('m',{zoomControl:false,attributionControl:true});
const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);
const all=[];
for(const l of D.lines){L.polyline(l.coords,{color:'#fff',weight:(l.w||5)+4,opacity:.9}).addTo(map);L.polyline(l.coords,{color:l.color,weight:l.w||5,dashArray:l.dash||null}).addTo(map);all.push(...l.coords);}
for(const k of D.markers){L.circleMarker([k.lat,k.lon],{radius:k.r||7,color:'#222',weight:2,fillColor:k.color,fillOpacity:1}).addTo(map);
 L.marker([k.lat,k.lon],{icon:L.divIcon({className:'',html:'<div class="lb" style="border-color:'+k.color+'">'+k.label+'</div>',iconSize:null,iconAnchor:k.anchor||[-10,12]})}).addTo(map);all.push([k.lat,k.lon]);}
map.fitBounds(L.latLngBounds(all).pad(${m.pad ?? 0.18}),{maxZoom:${m.maxZoom ?? 16}});
tiles.on('load',()=>{window.ready=true;});
</script></body></html>`;

const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const summary = {};
const browser = await chromium.launch();
try {
  for (const m of spec) {
    const lines = [];
    for (const l of m.lines ?? []) {
      if (l.prof) {
        const r = await route(l.prof, l.pts);
        summary[`${m.name}:${l.id}`] = { m: r.m, min: Math.round(r.s / 60) };
        lines.push({ ...l, coords: r.c });
      } else lines.push({ ...l, coords: l.pts });
    }
    const tab = await browser.newPage({ viewport: { width: m.w ?? 900, height: m.h ?? 520 }, deviceScaleFactor: 2 });
    await tab.setContent(page(m, { lines, markers: m.markers ?? [] }));
    await tab.waitForFunction(() => window.ready === true, null, { timeout: 30000 });
    await tab.waitForTimeout(500);
    await tab.screenshot({ path: join(outDir, `${m.name}.jpg`), type: 'jpeg', quality: 78 });
    await tab.close();
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(summary, null, 1));
