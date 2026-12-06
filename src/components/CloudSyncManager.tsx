import { useEffect } from 'react'
import {
  mergeLearningSnapshots,
  snapshotFromState,
} from '../lib/learning-sync'
import {
  pullCloudLearningRecords,
  pushCloudLearningSnapshot,
} from '../lib/learning-sync-api'
import { useLearningStore } from '../store/useLearningStore'
import { useSyncStore } from '../store/useSyncStore'

export function CloudSyncManager() {
  const syncCode = useSyncStore((state) => state.syncCode)
  const deviceId = useSyncStore((state) => state.deviceId)
  const syncRequest = useSyncStore((state) => state.syncRequest)
  const markSyncing = useSyncStore((state) => state.markSyncing)
  const markSynced = useSyncStore((state) => state.markSynced)
  const markSyncError = useSyncStore(
    (state) => state.markSyncError,
  )

  useEffect(() => {
    if (!syncCode) return

    let disposed = false
    let running = false
    let queued = false
    let lastPushed = ''
    let debounceTimer: ReturnType<typeof setTimeout> | undefined

    const performSync = async () => {
      if (running) {
        queued = true
        return
      }

      running = true
      markSyncing()

      try {
        const records = await pullCloudLearningRecords({
          syncCode,
          deviceId,
        })
        if (disposed) return

        const localSnapshot = snapshotFromState(
          useLearningStore.getState(),
        )
        const merged = mergeLearningSnapshots([
          localSnapshot,
          ...records.map((record) => record.snapshot),
        ])
        const serialized = JSON.stringify(merged)

        if (serialized !== JSON.stringify(localSnapshot)) {
          useLearningStore
            .getState()
            .applyLearningSnapshot(merged)
        }

        await pushCloudLearningSnapshot(
          { syncCode, deviceId },
          merged,
        )
        if (disposed) return

        lastPushed = serialized
        markSynced(new Date().toISOString())
      } catch (error) {
        if (disposed) return
        markSyncError(
          error instanceof Error
            ? error.message
            : '云端同步失败，请稍后重试。',
        )
      } finally {
        running = false
        if (queued && !disposed) {
          queued = false
          debounceTimer = setTimeout(performSync, 250)
        }
      }
    }

    const scheduleSync = (delay = 800) => {
      if (debounceTimer) clearTimeout(debounceTimer)
      debounceTimer = setTimeout(performSync, delay)
    }

    const unsubscribe = useLearningStore.subscribe(
      (state, previousState) => {
        if (
          state.marksByArticle ===
            previousState.marksByArticle &&
          state.removedAtByMark ===
            previousState.removedAtByMark
        ) {
          return
        }

        const snapshot = snapshotFromState(state)
        if (JSON.stringify(snapshot) !== lastPushed) {
          scheduleSync()
        }
      },
    )

    const handleFocus = () => scheduleSync(100)
    const handleManualSync = () => scheduleSync(0)
    const interval = setInterval(performSync, 5 * 60 * 1000)

    window.addEventListener('focus', handleFocus)
    window.addEventListener(
      'daily-reader:sync-now',
      handleManualSync,
    )
    void performSync()

    return () => {
      disposed = true
      unsubscribe()
      clearInterval(interval)
      if (debounceTimer) clearTimeout(debounceTimer)
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener(
        'daily-reader:sync-now',
        handleManualSync,
      )
    }
  }, [
    deviceId,
    markSynced,
    markSyncError,
    markSyncing,
    syncCode,
    syncRequest,
  ])

  return null
}
