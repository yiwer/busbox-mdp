export const MAX_DATAIO_UPLOAD_BYTES = 16 * 1024 * 1024;

export function isAllowedImportFileName(fileName: string): boolean {
  const lower = fileName.trim().toLowerCase();
  return lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.xlsx');
}

export function isXlsxFileName(fileName: string): boolean {
  return fileName.trim().toLowerCase().endsWith('.xlsx');
}

export const MAX_STOP_CSV_BYTES = 64 * 1024 * 1024;

export function useCsvParts(file: File): boolean {
  // A CSV can cross the ordinary 500k-cell ceiling even below 16 MiB.
  return /\.csv$/i.test(file.name) && file.size >= 500_000;
}

export async function fileToBase64(file: File): Promise<string> {
  return bytesToBase64(new Uint8Array(await file.arrayBuffer()));
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...chunk);
  }
  return globalThis.btoa(binary);
}

export interface StopsExportFilterInput {
  q?: string;
  cityIds?: readonly string[];
  districtIds?: readonly string[];
  streetIds?: readonly string[];
  roadCodes?: readonly string[];
  platformTypeCodes?: readonly string[];
  directions?: readonly string[];
  status?: string;
  r13?: string;
}

export function buildStopsExportFilters(input: StopsExportFilterInput): Record<string, unknown> {
  const filters: Record<string, unknown> = {};
  const kw = input.q?.trim();
  if (kw) filters.keyword = kw;
  if (input.cityIds && input.cityIds.length > 0) filters.cityIds = [...input.cityIds];
  if (input.districtIds && input.districtIds.length > 0) filters.districtIds = [...input.districtIds];
  if (input.streetIds && input.streetIds.length > 0) filters.streetIds = [...input.streetIds];
  if (input.roadCodes && input.roadCodes.length > 0) filters.roadCodes = [...input.roadCodes];
  if (input.platformTypeCodes && input.platformTypeCodes.length > 0) {
    filters.platformTypeCodes = [...input.platformTypeCodes];
  }
  // Explicitly preserve "0" direction code without falsy coercion
  if (input.directions && input.directions.length > 0) {
    filters.directions = input.directions.filter(d => d.trim().length > 0);
  }
  if (input.status === 'active' || input.status === 'disabled') {
    filters.status = input.status;
  }
  const r13 = input.r13?.trim();
  if (r13 === 'any') {
    filters.r13Any = true;
  } else if (r13) {
    filters.r13Rules = [r13];
  }
  return filters;
}

export interface LinesExportFilterInput {
  q?: string;
  companyIds?: readonly string[];
  lineTypeCodes?: readonly string[];
  fareSystemCodes?: readonly string[];
  status?: string;
  cityIds?: readonly string[];
  districtIds?: readonly string[];
  streetIds?: readonly string[];
  lineId?: string;
  patternId?: string;
}

export function buildLinesExportFilters(input: LinesExportFilterInput): Record<string, unknown> {
  const filters: Record<string, unknown> = {};
  const kw = input.q?.trim();
  if (kw) filters.keyword = kw;
  if (input.companyIds && input.companyIds.length > 0) filters.companyIds = [...input.companyIds];
  if (input.lineTypeCodes && input.lineTypeCodes.length > 0) {
    filters.lineTypeCodes = [...input.lineTypeCodes];
  }
  if (input.fareSystemCodes && input.fareSystemCodes.length > 0) {
    filters.fareSystemCodes = [...input.fareSystemCodes];
  }
  if (input.status === 'running' || input.status === 'suspended') {
    filters.status = input.status;
  }
  if (input.cityIds && input.cityIds.length > 0) filters.cityIds = [...input.cityIds];
  if (input.districtIds && input.districtIds.length > 0) filters.districtIds = [...input.districtIds];
  if (input.streetIds && input.streetIds.length > 0) filters.streetIds = [...input.streetIds];
  if (input.lineId) filters.lineId = input.lineId;
  if (input.patternId) filters.patternId = input.patternId;
  return filters;
}

export { triggerPresignedDownload } from './downloadHelpers';
