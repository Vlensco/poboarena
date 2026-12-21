/** Indonesian mobile number in WhatsApp form (628xxxxxxxxx), or null when it can't be one. Safe on client and server. */
export function normalizeWa(raw: string | null | undefined): string | null {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = `62${d.slice(1)}`;
  else if (d.startsWith('8')) d = `62${d}`;
  // shortcut: Indonesian numbers only (country is fixed to /id), widen when SG/MY members can register.
  return /^628\d{7,11}$/.test(d) ? d : null;
}

/** 6281234567890 -> +62 812-3456-7890 for display. */
export function formatWa(wa: string): string {
  const n = normalizeWa(wa);
  if (!n) return wa;
  const local = n.slice(2);
  return `+62 ${local.slice(0, 3)}-${local.slice(3, 7)}-${local.slice(7)}`;
}
