const STORAGE_PREFIX = 'cf_job_cover_v1:';
const memoryCovers = new Map<string, string>();

export function saveJobCover(jobId: string, dataUrl: string): void {
  if (!jobId || !dataUrl) return;
  memoryCovers.set(jobId, dataUrl);
  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}${jobId}`, dataUrl);
  } catch {
    // Ignore quota errors on large base64 frames
  }
}

export function getJobCover(jobId: string): string | null {
  if (!jobId) return null;
  const mem = memoryCovers.get(jobId);
  if (mem) return mem;
  try {
    const stored = sessionStorage.getItem(`${STORAGE_PREFIX}${jobId}`);
    if (stored) {
      memoryCovers.set(jobId, stored);
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}