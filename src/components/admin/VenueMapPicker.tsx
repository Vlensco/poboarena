'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, ExternalLink, Loader2, Map as MapIcon, MapPin, Minus, Plus, Search } from 'lucide-react';
import { buildGoogleMapsEmbedUrl, buildGoogleMapsUrl, isGoogleMapsUrl } from '@/lib/maps';
import { inputCls } from './ui';

export interface VenueSelection {
  venue: string;
  venueAddress: string;
  venueLat?: number;
  venueLng?: number;
  venueMapUrl: string;
}

interface SearchPlace {
  name: string;
  address: string;
  lat: number;
  lng: number;
  mapUrl: string;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 4;
const MAX_ZOOM = 19;
// Default center: Batam, Indonesia
const DEFAULT_LAT = 1.130475;
const DEFAULT_LNG = 104.053048;

function latLngToWorld(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const sin = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldToLatLng(x: number, y: number, zoom: number): { lat: number; lng: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

interface VenueMapPickerProps {
  value: VenueSelection;
  onChange: (next: VenueSelection) => void;
}

export const VenueMapPicker: React.FC<VenueMapPickerProps> = ({ value, onChange }) => {
  const [center, setCenter] = useState({
    lat: typeof value.venueLat === 'number' ? value.venueLat : DEFAULT_LAT,
    lng: typeof value.venueLng === 'number' ? value.venueLng : DEFAULT_LNG,
  });
  const [zoom, setZoom] = useState(typeof value.venueLat === 'number' ? 16 : 12);
  const [mapMode, setMapMode] = useState<'picker' | 'gmaps'>('picker');
  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [resolvingPin, setResolvingPin] = useState(false);
  const [results, setResults] = useState<SearchPlace[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [tileProvider, setTileProvider] = useState<'google' | 'osm'>('osm');

  const mapBoxRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef({ center, zoom });
  viewRef.current = { center, zoom };

  useEffect(() => {
    fetch('/api/maps?action=tiles', { cache: 'no-store' })
      .then(r => r.json())
      .then((d: { provider?: string }) => setTileProvider(d.provider === 'google' ? 'google' : 'osm'))
      .catch(() => {});
  }, []);

  // Trackpad two-finger scroll / pinch / mouse wheel zooms around the cursor, like Google Maps.
  // Native listener because React's onWheel is passive and can't stop the page from scrolling.
  useEffect(() => {
    const el = mapBoxRef.current;
    if (!el) return;
    let acc = 0;
    let lastStep = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      acc += e.deltaMode === 1 ? e.deltaY * 40 : e.ctrlKey ? e.deltaY * 4 : e.deltaY;
      const now = Date.now();
      if (Math.abs(acc) < 50 || now - lastStep < 140) return;
      const { center: c, zoom: z } = viewRef.current;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z + (acc > 0 ? -1 : 1)));
      acc = 0;
      lastStep = now;
      if (nextZoom === z) return;
      const rect = el.getBoundingClientRect();
      const ox = e.clientX - rect.left - rect.width / 2;
      const oy = e.clientY - rect.top - rect.height / 2;
      const w = latLngToWorld(c.lat, c.lng, z);
      const f = Math.pow(2, nextZoom - z);
      setCenter(worldToLatLng((w.x + ox) * f - ox, (w.y + oy) * f - oy, nextZoom));
      setZoom(nextZoom);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [mapMode]);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    worldX: number;
    worldY: number;
    moved: boolean;
  } | null>(null);

  const selectPlace = useCallback(
    (place: SearchPlace) => {
      setCenter({ lat: place.lat, lng: place.lng });
      setZoom(z => Math.max(z, 16));
      setResults([]);
      setSearchError(null);
      onChange({
        venue: place.name,
        venueAddress: place.address,
        venueLat: place.lat,
        venueLng: place.lng,
        venueMapUrl: place.mapUrl || buildGoogleMapsUrl({ venueLat: place.lat, venueLng: place.lng }),
      });
    },
    [onChange]
  );

  const runSearch = async () => {
    const q = searchText.trim();
    if (!q) return;
    setSearching(true);
    setSearchError(null);
    setResults([]);
    try {
      if (isGoogleMapsUrl(q)) {
        const res = await fetch(`/api/maps?action=resolve&url=${encodeURIComponent(q)}`, { cache: 'no-store' });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          place?: { name?: string; address?: string; lat?: number | null; lng?: number | null; mapUrl?: string };
        } | null;
        if (!res.ok || !data?.ok || !data.place) {
          setSearchError(data?.error || 'Link Google Maps tidak dapat dibaca.');
          return;
        }
        const p = data.place;
        if (typeof p.lat === 'number' && typeof p.lng === 'number') {
          selectPlace({
            name: p.name || value.venue || 'Lokasi Event',
            address: p.address || '',
            lat: p.lat,
            lng: p.lng,
            mapUrl: p.mapUrl || q,
          });
        } else {
          onChange({
            ...value,
            venueMapUrl: p.mapUrl || q,
          });
          setSearchError('Link Google Maps disimpan! Kamu juga bisa klik langsung di peta untuk menaruh pin koordinat.');
        }
        return;
      }

      const res = await fetch(
        `/api/maps?action=search&q=${encodeURIComponent(q)}&country=id&lat=${center.lat.toFixed(5)}&lng=${center.lng.toFixed(5)}`,
        { cache: 'no-store' }
      );
      const data = (await res.json().catch(() => null)) as { ok?: boolean; results?: SearchPlace[] } | null;
      const list = data?.results || [];
      if (list.length === 0) {
        setSearchError('Lokasi tidak ditemukan di peta Indonesia. Buka di Google Maps lewat tombol di bawah, salin link Share (maps.app.goo.gl), lalu tempel di kolom cari ini — atau klik langsung di peta.');
      } else {
        setResults(list);
      }
    } catch {
      setSearchError('Gagal mencari lokasi. Kamu tetap bisa klik langsung di peta atau isi nama tempat secara manual.');
    } finally {
      setSearching(false);
    }
  };

  const dropPinAt = async (lat: number, lng: number) => {
    setResolvingPin(true);
    const mapUrl = buildGoogleMapsUrl({ venueLat: lat, venueLng: lng });
    onChange({
      ...value,
      venueLat: lat,
      venueLng: lng,
      venueMapUrl: mapUrl,
    });
    try {
      const res = await fetch(`/api/maps?action=reverse&lat=${lat}&lng=${lng}`, { cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; place?: SearchPlace } | null;
      if (data?.ok && data.place) {
        onChange({
          venue: data.place.name || value.venue || 'Lokasi Terpilih',
          venueAddress: data.place.address || '',
          venueLat: lat,
          venueLng: lng,
          venueMapUrl: mapUrl,
        });
      }
    } finally {
      setResolvingPin(false);
    }
  };

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setSearchError('Browser tidak mendukung GPS lokasi otomatis.');
      return;
    }
    setResolvingPin(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCenter({ lat, lng });
        setZoom(16);
        void dropPinAt(lat, lng);
      },
      () => {
        setResolvingPin(false);
        setSearchError('Izin lokasi ditolak. Cari lokasi atau klik langsung di peta.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Interactive Slippy Map pointer handlers (drag to pan, click to drop pin)
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const world = latLngToWorld(center.lat, center.lng, zoom);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      worldX: world.x,
      worldY: world.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) drag.moved = true;
    if (!drag.moved) return;
    const next = worldToLatLng(drag.worldX - dx, drag.worldY - dy, zoom);
    setCenter(next);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.moved) return;
    const rect = mapBoxRef.current?.getBoundingClientRect();
    if (!rect) return;
    const offsetX = e.clientX - rect.left - rect.width / 2;
    const offsetY = e.clientY - rect.top - rect.height / 2;
    const centerWorld = latLngToWorld(center.lat, center.lng, zoom);
    const clicked = worldToLatLng(centerWorld.x + offsetX, centerWorld.y + offsetY, zoom);
    setCenter(clicked);
    void dropPinAt(clicked.lat, clicked.lng);
  };

  // Compute visible OSM tiles around current center
  const centerWorld = latLngToWorld(center.lat, center.lng, zoom);
  const centerTileX = Math.floor(centerWorld.x / TILE_SIZE);
  const centerTileY = Math.floor(centerWorld.y / TILE_SIZE);
  const maxTile = Math.pow(2, zoom);
  const tiles: { key: string; url: string; left: number; top: number }[] = [];
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const tx = ((centerTileX + dx) % maxTile + maxTile) % maxTile;
      const ty = centerTileY + dy;
      if (ty < 0 || ty >= maxTile) continue;
      tiles.push({
        key: `${zoom}-${centerTileX + dx}-${ty}`,
        url:
          tileProvider === 'google'
            ? `/api/maps/tile/${zoom}/${tx}/${ty}`
            : `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`,
        left: (centerTileX + dx) * TILE_SIZE - centerWorld.x,
        top: ty * TILE_SIZE - centerWorld.y,
      });
    }
  }

  // Pin position relative to map center
  const hasPin = typeof value.venueLat === 'number' && typeof value.venueLng === 'number';
  const pinOffset = hasPin
    ? (() => {
        const pw = latLngToWorld(value.venueLat!, value.venueLng!, zoom);
        return { x: pw.x - centerWorld.x, y: pw.y - centerWorld.y };
      })()
    : null;

  const googleMapsLink = buildGoogleMapsUrl(value);
  const googleMapsEmbed = buildGoogleMapsEmbedUrl(value);

  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[var(--pobo-accent)]" /> Lokasi Event &amp; Google Maps
          </span>
          <p className="text-xs text-zinc-500">
            Cari nama lapangan, tempel link Google Maps, atau klik langsung di peta untuk menaruh pin lokasi.
          </p>
        </div>
        <div className="flex items-center gap-1 bg-white border border-zinc-200 rounded-lg p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMapMode('picker')}
            className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
              mapMode === 'picker' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Pilih di Peta
          </button>
          <button
            type="button"
            onClick={() => setMapMode('gmaps')}
            className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
              mapMode === 'gmaps' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Preview Google Maps
          </button>
        </div>
      </div>

      {/* Search / Paste Google Maps Link */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void runSearch();
              }
            }}
            placeholder="Cari tempat (mis. Elite 2 Bengkong Batam) atau tempel link Google Maps…"
            className={`${inputCls} pl-9`}
          />
        </div>
        <button
          type="button"
          disabled={searching || !searchText.trim()}
          onClick={() => void runSearch()}
          className="min-h-[40px] px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          Cari
        </button>
      </div>

      {searchError && (
        <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <p className="flex-1 min-w-[200px]">{searchError}</p>
          {searchText.trim() && !isGoogleMapsUrl(searchText.trim()) && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(searchText.trim())}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-amber-300 text-amber-950 font-semibold hover:bg-amber-100 shrink-0"
            >
              Cari di Google Maps <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {results.length > 0 && (
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-sm">
          <ul className="divide-y divide-zinc-100 max-h-56 overflow-y-auto">
            {results.map((r, idx) => (
              <li key={`${r.lat}-${r.lng}-${idx}`}>
                <button
                  type="button"
                  onClick={() => selectPlace(r)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-zinc-50 flex items-start gap-2.5 cursor-pointer transition"
                >
                  <MapPin className="w-4 h-4 text-[var(--pobo-accent)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-900 truncate">{r.name}</div>
                    <div className="text-[11px] text-zinc-500 line-clamp-2">{r.address}</div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
          {searchText.trim() && !isGoogleMapsUrl(searchText.trim()) && (
            <div className="px-3.5 py-2 bg-zinc-50 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-600">
              <span>Lokasi belum pas? Salin link Share dari Google Maps lalu tempel di kolom atas.</span>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(searchText.trim())}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-zinc-900 hover:underline shrink-0"
              >
                Cari &ldquo;{searchText.trim()}&rdquo; di Google Maps <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      )}

      {/* Interactive Map OR Google Maps Embed Preview */}
      {mapMode === 'picker' ? (
        <div
          ref={mapBoxRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          className="relative h-64 sm:h-72 w-full rounded-xl overflow-hidden border border-zinc-300 bg-zinc-200 select-none touch-none cursor-crosshair"
        >
          {/* Slippy OpenStreetMap Tiles */}
          <div className="absolute inset-0 pointer-events-none">
            {tiles.map(t => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={t.key}
                src={t.url}
                alt=""
                draggable={false}
                style={{
                  position: 'absolute',
                  width: TILE_SIZE,
                  height: TILE_SIZE,
                  left: `calc(50% + ${t.left}px)`,
                  top: `calc(50% + ${t.top}px)`,
                }}
              />
            ))}
          </div>

          {/* Dropped Pin Marker */}
          {pinOffset && (
            <div
              className="absolute pointer-events-none z-10 -translate-x-1/2 -translate-y-full"
              style={{
                left: `calc(50% + ${pinOffset.x}px)`,
                top: `calc(50% + ${pinOffset.y}px)`,
              }}
            >
              <div className="flex flex-col items-center">
                {value.venue && (
                  <span className="mb-1 px-2 py-0.5 rounded bg-zinc-950/90 text-white text-[10px] font-bold whitespace-nowrap shadow">
                    {value.venue}
                  </span>
                )}
                <div className="w-8 h-8 rounded-full bg-[var(--pobo-accent)] border-2 border-white shadow-lg flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-white" strokeWidth={2.5} />
                </div>
              </div>
            </div>
          )}

          {/* Top-left hint */}
          <div className="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded-lg bg-zinc-950/80 text-white text-[11px] font-medium pointer-events-none flex items-center gap-1.5">
            {resolvingPin ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Mengambil nama alamat…
              </>
            ) : (
              <>
                <MapIcon className="w-3.5 h-3.5 text-[var(--pobo-accent)]" /> Klik untuk menaruh pin · Geser untuk pindah · Scroll / 2 jari untuk zoom
              </>
            )}
          </div>

          {/* Zoom & GPS Controls */}
          <div
            className="absolute top-2.5 right-2.5 z-20 flex flex-col gap-1"
            onPointerDown={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoom(z => Math.min(MAX_ZOOM, z + 1))}
              aria-label="Perbesar peta"
              className="w-8 h-8 rounded-lg bg-white border border-zinc-300 shadow flex items-center justify-center text-zinc-800 hover:bg-zinc-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(z => Math.max(MIN_ZOOM, z - 1))}
              aria-label="Perkecil peta"
              className="w-8 h-8 rounded-lg bg-white border border-zinc-300 shadow flex items-center justify-center text-zinc-800 hover:bg-zinc-50 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleUseMyLocation}
              title="Gunakan lokasi saya"
              aria-label="Gunakan lokasi saya"
              className="w-8 h-8 rounded-lg bg-white border border-zinc-300 shadow flex items-center justify-center text-zinc-800 hover:bg-zinc-50 cursor-pointer"
            >
              <Crosshair className="w-4 h-4" />
            </button>
          </div>

          <span className="absolute bottom-1 right-2 z-10 text-[10px] bg-white/80 px-1.5 rounded text-zinc-600 pointer-events-none">
            {tileProvider === 'google' ? `Data peta ©${new Date().getFullYear()} Google` : '© OpenStreetMap'}
          </span>
        </div>
      ) : (
        <div className="h-64 sm:h-72 w-full rounded-xl overflow-hidden border border-zinc-300 bg-zinc-100">
          {googleMapsEmbed ? (
            <iframe
              title="Preview Lokasi Google Maps"
              src={googleMapsEmbed}
              className="w-full h-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500 p-4 text-center">
              Pilih lokasi di peta atau ketik nama tempat terlebih dahulu untuk melihat preview Google Maps.
            </div>
          )}
        </div>
      )}

      {/* Editable Venue Details */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">Nama Tempat / Venue *</label>
          <input
            value={value.venue}
            onChange={e => onChange({ ...value, venue: e.target.value })}
            placeholder="Contoh: Elite 2 Mini Soccer, Bengkong"
            className={inputCls}
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">Alamat Lengkap (Otomatis dari Peta)</label>
          <input
            value={value.venueAddress}
            onChange={e => onChange({ ...value, venueAddress: e.target.value })}
            placeholder="Alamat lengkap venue…"
            className={inputCls}
          />
        </div>
      </div>

      {/* Google Maps Link Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
        <div className="text-zinc-500 font-mono text-[11px] truncate flex-1 min-w-[180px]">
          {hasPin
            ? `Pin: ${value.venueLat!.toFixed(5)}, ${value.venueLng!.toFixed(5)}`
            : 'Belum ada pin peta — klik peta atau cari nama tempat di atas'}
        </div>
        {googleMapsLink && (
          <a
            href={googleMapsLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-300 hover:border-[color:var(--pobo-accent)] text-zinc-900 font-semibold text-xs shrink-0"
          >
            <MapPin className="w-3.5 h-3.5 text-[var(--pobo-accent)]" />
            <span>Buka di Google Maps</span>
            <ExternalLink className="w-3 h-3 text-zinc-500" />
          </a>
        )}
      </div>
    </div>
  );
};
