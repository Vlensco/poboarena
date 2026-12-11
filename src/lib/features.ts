/**
 * Centralized feature flags for premium upsell modules.
 * All default to false; flip to "true" in .env to unlock without code rewrites.
 */
export const FEATURES = {
  aiFaceSort: process.env.NEXT_PUBLIC_ENABLE_AI_FACE_SORT === 'true',
  pointsSystem: process.env.NEXT_PUBLIC_ENABLE_POINTS_SYSTEM === 'true',
  csvExport: process.env.NEXT_PUBLIC_ENABLE_CSV_EXPORT === 'true',
  coupons: process.env.NEXT_PUBLIC_ENABLE_COUPONS === 'true',
} as const;
