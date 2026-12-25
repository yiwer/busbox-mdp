/**
 * Shared browser download utilities for presigned CAS URLs (<=5-min TTL) and in-memory CSV manifests.
 * Safe no-op in non-DOM or headless test environments.
 */

export function triggerPresignedDownload(downloadUrl: string, fileName: string): void {
  if (typeof document === 'undefined') return;
  try {
    const anchor = document.createElement('a');
    anchor.href = downloadUrl;
    anchor.download = fileName;
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } catch {
    // Safe no-op in headless or restricted DOM environments
  }
}

export function triggerCsvDownload(csv: string, fileName: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  try {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = fileName;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    // Safe no-op in headless or restricted DOM environments
  }
}
