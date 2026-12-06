import type { LexemeMark } from '../types'
import { getMarkKey } from './mark-key'

export interface LearningSnapshot {
  marksByArticle: Record<string, LexemeMark[]>
  removedAtByMark: Record<string, string>
}

export interface CloudLearningRecord {
  deviceId: string
  updatedAt: string
  snapshot: LearningSnapshot
}

interface MarkEntry {
  articleId: string
  mark: LexemeMark
}

const syncAlphabetLength = 16

function randomHex(byteLength: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength))
  return Array.from(bytes, (value) =>
    value.toString(syncAlphabetLength).padStart(2, '0'),
  )
    .join('')
    .toUpperCase()
}

function timestamp(value: string | undefined): number {
  const parsed = Date.parse(value ?? '')
  return Number.isFinite(parsed) ? parsed : 0
}

export function normalizeSyncCode(value: string): string {
  return value.toUpperCase().replace(/[^A-F0-9]/g, '')
}

export function formatSyncCode(value: string): string {
  return normalizeSyncCode(value).match(/.{1,5}/g)?.join(' ') ?? ''
}

export function generateSyncCode(): string {
  return randomHex(20)
}

export function generateDeviceId(): string {
  return randomHex(16)
}

export function snapshotFromState(state: LearningSnapshot): LearningSnapshot {
  return {
    marksByArticle: state.marksByArticle,
    removedAtByMark: state.removedAtByMark,
  }
}

export function mergeLearningSnapshots(
  snapshots: LearningSnapshot[],
): LearningSnapshot {
  const marks = new Map<string, MarkEntry>()
  const removedAtByMark: Record<string, string> = {}

  for (const snapshot of snapshots) {
    for (const [articleId, articleMarks] of Object.entries(
      snapshot.marksByArticle,
    )) {
      for (const mark of articleMarks) {
        const key = getMarkKey(articleId, mark)
        const existing = marks.get(key)
        if (
          !existing ||
          timestamp(mark.markedAt) >= timestamp(existing.mark.markedAt)
        ) {
          marks.set(key, { articleId, mark })
        }
      }
    }

    for (const [key, removedAt] of Object.entries(
      snapshot.removedAtByMark,
    )) {
      if (timestamp(removedAt) >= timestamp(removedAtByMark[key])) {
        removedAtByMark[key] = removedAt
      }
    }
  }

  for (const [key, entry] of marks) {
    const removedAt = removedAtByMark[key]
    if (!removedAt) continue

    if (timestamp(removedAt) >= timestamp(entry.mark.markedAt)) {
      marks.delete(key)
    } else {
      delete removedAtByMark[key]
    }
  }

  const marksByArticle: Record<string, LexemeMark[]> = {}
  for (const { articleId, mark } of marks.values()) {
    marksByArticle[articleId] ??= []
    marksByArticle[articleId].push(mark)
  }

  for (const articleMarks of Object.values(marksByArticle)) {
    articleMarks.sort((left, right) =>
      left.markedAt.localeCompare(right.markedAt),
    )
  }

  return { marksByArticle, removedAtByMark }
}
