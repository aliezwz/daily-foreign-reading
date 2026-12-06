import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import {
  generateDeviceId,
  normalizeSyncCode,
} from '../lib/learning-sync'

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

interface SyncState {
  syncCode: string
  deviceId: string
  status: SyncStatus
  lastSyncedAt: string | null
  error: string
  syncRequest: number
  setSyncCode: (code: string) => void
  disconnect: () => void
  markSyncing: () => void
  markSynced: (syncedAt: string) => void
  markSyncError: (message: string) => void
  requestSync: () => void
}

export const useSyncStore = create<SyncState>()(
  persist(
    (set) => ({
      syncCode: '',
      deviceId: generateDeviceId(),
      status: 'idle',
      lastSyncedAt: null,
      error: '',
      syncRequest: 0,
      setSyncCode: (code) =>
        set({
          syncCode: normalizeSyncCode(code),
          status: 'idle',
          lastSyncedAt: null,
          error: '',
        }),
      disconnect: () =>
        set({
          syncCode: '',
          status: 'idle',
          lastSyncedAt: null,
          error: '',
        }),
      markSyncing: () =>
        set({ status: 'syncing', error: '' }),
      markSynced: (lastSyncedAt) =>
        set({ status: 'synced', lastSyncedAt, error: '' }),
      markSyncError: (error) =>
        set({ status: 'error', error }),
      requestSync: () =>
        set((state) => ({
          syncRequest: state.syncRequest + 1,
        })),
    }),
    {
      name: 'daily-reader:sync:v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        syncCode: state.syncCode,
        deviceId: state.deviceId,
      }),
    },
  ),
)
