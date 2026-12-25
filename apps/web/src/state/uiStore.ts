import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

export interface TransientNotice {
  status: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

/**
 * Lightweight Zustand store strictly restricted to ephemeral UI chrome state.
 * Server data MUST NEVER be cached here — all server state belongs in TanStack Query.
 */
export interface UiChromeState {
  sidebarCollapsed: boolean;
  themeMode: ThemeMode;
  notice: TransientNotice | null;
  assistantDrawerOpen: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  toggleThemeMode: () => void;
  setNotice: (notice: TransientNotice | null) => void;
  clearNotice: () => void;
  setAssistantDrawerOpen: (open: boolean) => void;
  toggleAssistantDrawer: () => void;
}

export const useUiStore = create<UiChromeState>(set => ({
  sidebarCollapsed: false,
  themeMode: 'light',
  notice: null,
  assistantDrawerOpen: false,
  setSidebarCollapsed: collapsed => set({ sidebarCollapsed: collapsed }),
  toggleSidebarCollapsed: () => set(state => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setThemeMode: mode => set({ themeMode: mode }),
  toggleThemeMode: () =>
    set(state => ({ themeMode: state.themeMode === 'light' ? 'dark' : 'light' })),
  setNotice: notice => set({ notice }),
  clearNotice: () => set({ notice: null }),
  setAssistantDrawerOpen: open => set({ assistantDrawerOpen: open }),
  toggleAssistantDrawer: () =>
    set(state => ({ assistantDrawerOpen: !state.assistantDrawerOpen })),
}));
