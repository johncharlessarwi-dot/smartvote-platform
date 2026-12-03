export function tallyMatchesTotal(counts: number[], total: number): boolean {
  if (!Array.isArray(counts) || counts.length > 10000 || !Number.isSafeInteger(total) || total < 0) return false;
  let sum = 0;
  for (const count of counts) {
    if (!Number.isSafeInteger(count) || count < 0) return false;
    sum += count;
    if (!Number.isSafeInteger(sum)) return false;
  }
  return sum === total;
}
