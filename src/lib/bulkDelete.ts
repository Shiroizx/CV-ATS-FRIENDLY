export interface BulkDeleteResult {
  deletedIds: string[];
  failedCount: number;
  lastError: Error | null;
}

/**
 * Menjalankan penghapusan massal secara bertahap (chunk concurrency) agar cleanup storage & webhook tetap aman.
 */
export async function runBulkDelete<T>(
  items: T[],
  getId: (item: T) => string,
  deleter: (item: T) => Promise<{ error: Error | null }>,
  concurrency = 4
): Promise<BulkDeleteResult> {
  const deletedIds: string[] = [];
  let failedCount = 0;
  let lastError: Error | null = null;

  for (let i = 0; i < items.length; i += concurrency) {
    const chunk = items.slice(i, i + concurrency);
    const results = await Promise.all(
      chunk.map(async (item) => {
        const res = await deleter(item);
        return { id: getId(item), error: res.error };
      })
    );
    for (const r of results) {
      if (r.error) {
        failedCount += 1;
        lastError = r.error;
      } else {
        deletedIds.push(r.id);
      }
    }
  }

  return { deletedIds, failedCount, lastError };
}
