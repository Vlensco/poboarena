import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsUrl,
  isGoogleMapsUrl,
  parseGoogleMapsCoords,
  parseGoogleMapsHtmlTitle,
  rankAndDedupePlaces,
} from './maps.ts';

test('parseGoogleMapsCoords extracts lat/lng and place name from common Google Maps URLs', () => {
  const placeUrl = 'https://www.google.com/maps/place/Elite+2+Mini+Soccer/@1.151234,104.032198,17z/data=!3m1!4b1!4m6!3m5!1s0x0!8m2!3d1.151299!4d104.032255';
  const parsed = parseGoogleMapsCoords(placeUrl);
  assert.ok(parsed);
  assert.equal(parsed.lat, 1.151299);
  assert.equal(parsed.lng, 104.032255);
  assert.equal(parsed.name, 'Elite 2 Mini Soccer');

  const atOnly = parseGoogleMapsCoords('https://www.google.com/maps/@1.1305,104.0531,15z');
  assert.deepEqual(atOnly, { lat: 1.1305, lng: 104.0531, name: undefined });

  const query = parseGoogleMapsCoords('https://www.google.com/maps/search/?api=1&query=1.1305,104.0531');
  assert.deepEqual(query, { lat: 1.1305, lng: 104.0531, name: undefined });

  const raw = parseGoogleMapsCoords('1.1305, 104.0531');
  assert.deepEqual(raw, { lat: 1.1305, lng: 104.0531 });
});

test('isGoogleMapsUrl validates only Google Maps hosts', () => {
  assert.equal(isGoogleMapsUrl('https://maps.app.goo.gl/abc123'), true);
  assert.equal(isGoogleMapsUrl('https://www.google.com/maps/place/Batam'), true);
  assert.equal(isGoogleMapsUrl('https://evil.example.com/maps'), false);
  assert.equal(isGoogleMapsUrl('not-a-url'), false);
});

test('buildGoogleMapsUrl and embed URL prefer coordinates and fall back to venue text', () => {
  assert.equal(
    buildGoogleMapsUrl({ venue: 'Arena A', venueLat: 1.13, venueLng: 104.05 }),
    'https://www.google.com/maps/search/?api=1&query=1.130000,104.050000'
  );
  assert.equal(
    buildGoogleMapsEmbedUrl({ venue: 'Arena A', venueLat: 1.13, venueLng: 104.05 }),
    'https://maps.google.com/maps?q=1.130000,104.050000&z=16&output=embed'
  );
  assert.equal(
    buildGoogleMapsUrl({ venue: 'Elite 2 Bengkong' }),
    'https://www.google.com/maps/search/?api=1&query=Elite%202%20Bengkong'
  );
});

test('parseGoogleMapsCoords extracts staticmap center coords and og:title from short-link HTML', () => {
  const html =
    '<meta property="og:title" content="Guard Arena Batam · Google Maps">' +
    '<meta property="og:image" content="https://maps.google.com/maps/api/staticmap?center=1.1384409%2C104.0119633&zoom=16">';
  const coords = parseGoogleMapsCoords(html);
  assert.ok(coords);
  assert.equal(coords.lat, 1.1384409);
  assert.equal(coords.lng, 104.0119633);
  assert.equal(parseGoogleMapsHtmlTitle(html), 'Guard Arena Batam');
});

test('rankAndDedupePlaces filters out foreign noise and puts exact Indonesian POI first', () => {
  const ranked = rankAndDedupePlaces(
    [
      {
        name: 'Coast Guard House Historic Inn',
        address: 'Arena Cove, Point Arena, CA, United States',
        lat: 38.91,
        lng: -123.7,
        mapUrl: 'https://maps.google.com',
        countryCode: 'US',
        isPoi: true,
      },
      {
        name: 'Batam Arena',
        address: 'Jalan Trans Barelang, Batam, Kepulauan Riau, Indonesia',
        lat: 1.0242,
        lng: 104.0119,
        mapUrl: 'https://maps.google.com',
        countryCode: 'ID',
        isPoi: true,
      },
      {
        name: 'Guard Arena',
        address: 'Komplek Baloi Blok 5, Lubuk Baja, Kepulauan Riau, 29444',
        lat: 1.1384409,
        lng: 104.0119633,
        mapUrl: 'https://maps.google.com',
        countryCode: 'IDN',
        isPoi: true,
        providerScore: 100,
      },
    ],
    'guard arena batam',
    { allowedCountries: ['ID'], biasLat: 1.130475, biasLng: 104.053048 }
  );
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].name, 'Guard Arena');
  assert.equal(ranked.some(r => r.name.includes('Coast Guard')), false);
});

test('rankAndDedupePlaces collapses same-name areas from different providers', () => {
  const area = (lat: number, lng: number, address: string) => ({
    name: 'Batam', address, lat, lng, mapUrl: 'https://maps.google.com', countryCode: 'ID', isPoi: false,
  });
  const ranked = rankAndDedupePlaces(
    [area(1.1287, 104.0403, 'Kepulauan Riau'), area(1.1493, 104.0249, 'Batam, Riau'), area(0.9605, 104.0689, 'Kepulauan Riau')],
    'guard batam'
  );
  assert.equal(ranked.length, 1);
});
