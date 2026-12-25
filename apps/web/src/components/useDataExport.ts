import { useMutation } from '@tanstack/react-query';
import type { DataExportRequest, TrackRef } from '@hbads-busbox/api-client';
import { useApiClient } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type { DataExportDataset, DataExportResult } from '../api/types';
import { triggerPresignedDownload } from '../domain/dataIoHelpers';
import type { AppLocale } from '../i18n/locale';

export interface RunDataExportInput extends Pick<DataExportRequest, 'format' | 'filters'> {
  dataset: DataExportDataset;
  track: TrackRef;
  scope?: 'summary' | 'pattern_stops' | string;
}

export function useDataExport({
  locale,
  onSuccess,
  onError,
}: {
  locale: AppLocale;
  onSuccess?: (result: DataExportResult) => void;
  onError?: (problem: FormattedProblem) => void;
}) {
  const api = useApiClient();

  const mutation = useMutation({
    mutationFn: async (input: RunDataExportInput) => {
      const res = await api.exportData({
        dataset: input.dataset,
        format: input.format ?? 'csv',
        track: input.track,
        scope: input.scope,
        filters: input.filters ?? {},
      });
      const result = res.data;
      if (input.dataset === 'stops') {
        const blob = await api.downloadStopExport(result.downloadUrl);
        const url = URL.createObjectURL(blob);
        triggerPresignedDownload(url, result.fileName);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        triggerPresignedDownload(result.downloadUrl, result.fileName);
      }
      return result;
    },
    onSuccess: result => {
      onSuccess?.(result);
    },
    onError: err => {
      onError?.(formatApiProblemMessage(err, locale));
    },
  });

  return {
    exportData: (input: RunDataExportInput) => mutation.mutate(input),
    isExporting: mutation.isPending,
  };
}
