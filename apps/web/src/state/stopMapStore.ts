import { create } from 'zustand';
import type { ViewportBounds } from '../api/types';

export interface StopMapCamera {
  center: [number, number];
  zoom: number;
}

export interface PendingFocusStopCommand {
  stopId: string;
  lat?: number;
  lng?: number;
  zoom?: number;
  nonce: number;
}

export interface PreViewportSnapshot {
  page: number;
  cursor: string;
  cursorStack: string[];
  selectedId: string;
  filtersKey: string;
}

/**
 * Layer 3 ephemeral Zustand store strictly restricted to high-frequency map UI state
 * and stop-editor explicit map-pick guard state.
 * Server stop records MUST NEVER be stored here — all server state belongs in TanStack Query.
 */
export interface StopMapUiState {
  camera: StopMapCamera | null;
  liveBounds: ViewportBounds | null;
  sdkStatus: 'loading' | 'live' | 'unavailable';
  preViewportSnapshot: PreViewportSnapshot | null;
  isEditorPicking: boolean;
  pendingFocusStop: PendingFocusStopCommand | null;
  setCamera: (camera: StopMapCamera | null) => void;
  setLiveBounds: (bounds: ViewportBounds | null) => void;
  setSdkStatus: (status: 'loading' | 'live' | 'unavailable') => void;
  setPreViewportSnapshot: (snapshot: PreViewportSnapshot | null) => void;
  setIsEditorPicking: (picking: boolean) => void;
  requestFocusStop: (target: Omit<PendingFocusStopCommand, 'nonce'>) => void;
  clearPendingFocusStop: () => void;
  resetMapUiState: () => void;
}

export const useStopMapStore = create<StopMapUiState>(set => ({
  camera: null,
  liveBounds: null,
  sdkStatus: 'loading',
  preViewportSnapshot: null,
  isEditorPicking: false,
  pendingFocusStop: null,
  setCamera: camera => set({ camera }),
  setLiveBounds: liveBounds => set({ liveBounds }),
  setSdkStatus: sdkStatus => set({ sdkStatus }),
  setPreViewportSnapshot: preViewportSnapshot => set({ preViewportSnapshot }),
  setIsEditorPicking: isEditorPicking => set({ isEditorPicking }),
  requestFocusStop: target =>
    set(state => ({
      pendingFocusStop: {
        ...target,
        nonce: (state.pendingFocusStop?.nonce ?? 0) + 1,
      },
    })),
  clearPendingFocusStop: () => set({ pendingFocusStop: null }),
  resetMapUiState: () =>
    set({
      camera: null,
      liveBounds: null,
      sdkStatus: 'loading',
      preViewportSnapshot: null,
      isEditorPicking: false,
      pendingFocusStop: null,
    }),
}));
