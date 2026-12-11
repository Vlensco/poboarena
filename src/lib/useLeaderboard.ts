'use client';

import { useCallback, useEffect, useState } from 'react';
import type { LeaderboardRow } from '@/types';

export function useLeaderboard(enabled = true): { rows: LeaderboardRow[] | null; reload: () => void } {
  const [rows, setRows] = useState<LeaderboardRow[] | null>(enabled ? null : []);
  const reload = useCallback(() => {
    if (!enabled) {
      setRows([]);
      return;
    }
    fetch('/api/leaderboard', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => setRows(d.ok ? d.rows : []))
      .catch(() => setRows([]));
  }, [enabled]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { rows, reload };
}
