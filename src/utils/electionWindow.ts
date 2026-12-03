function parseUtcIso(value: string): number | null {
  const dateOnly = /^\\d{4}-\\d{2}-\\d{2}$/.test(value);
  const timestamp = /^(\\d{4}-\\d{2}-\\d{2})T(\\d{2}):(\\d{2}):(\\d{2})(?:\\.(\\d{1,3}))?Z$/.exec(value);
  if (!dateOnly && !timestamp) return null;

  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) return null;
  const parsed = new Date(milliseconds);
  if (dateOnly) return parsed.toISOString().slice(0, 10) === value ? milliseconds : null;

  const fraction = (timestamp?.[5] ?? '').padEnd(3, '0');
  const normalized = parsed.toISOString();
  const expected = timestamp
    ? timestamp[1] + 'T' + timestamp[2] + ':' + timestamp[3] + ':' + timestamp[4] + '.' + fraction + 'Z'
    : '';
  return normalized === expected ? milliseconds : null;
}

export function isElectionOpen(start: string, end: string, now: string): boolean {
  if (typeof start !== 'string' || typeof end !== 'string' || typeof now !== 'string') return false;
  const startAt = parseUtcIso(start);
  const endAt = parseUtcIso(end);
  const currentAt = parseUtcIso(now);
  return startAt !== null && endAt !== null && currentAt !== null
    && startAt < endAt && currentAt >= startAt && currentAt <= endAt;
}
