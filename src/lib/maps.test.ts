import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGoogleMapsEmbedUrl, buildGoogleMapsUrl, isGoogleMapsUrl, parseGoogleMapsCoords } from './maps.ts';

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
