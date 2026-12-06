import type { LexemeMark } from '../types'

interface PersistedLearningState {
  marksByArticle?: unknown
  removedAtByMark?: unknown
  [key: string]: unknown
}

interface LegacyWordMark {
  token?: unknown
  lemma?: unknown
  context?: unknown
  markedAt?: unknown
  kind?: unknown
  text?: unknown
  normalized?: unknown
}

function migrateMark(value: unknown): LexemeMark | null {
  if (!value || typeof value !== 'object') return null
  const mark = value as LegacyWordMark
  const normalized =
    typeof mark.normalized === 'string'
      ? mark.normalized
      : typeof mark.token === 'string'
        ? mark.token
        : ''
  const lemma =
    typeof mark.lemma === 'string' ? mark.lemma : normalized
  const context =
    typeof mark.context === 'string' ? mark.context : ''
  const markedAt =
    typeof mark.markedAt === 'string'
      ? mark.markedAt
      : new Date(0).toISOString()

  if (!normalized) return null

  return {
    kind: mark.kind === 'phrase' ? 'phrase' : 'word',
    text: typeof mark.text === 'string' ? mark.text : lemma,
    normalized,
    lemma,
    context,
    markedAt,
  }
}

export function migrateLearningState(
  persistedState: unknown,
): PersistedLearningState {
  if (!persistedState || typeof persistedState !== 'object') {
    return {}
  }

  const state = persistedState as PersistedLearningState
  const removedAtByMark =
    state.removedAtByMark &&
    typeof state.removedAtByMark === 'object' &&
    !Array.isArray(state.removedAtByMark)
      ? Object.fromEntries(
          Object.entries(
            state.removedAtByMark as Record<string, unknown>,
          ).filter(
            (entry): entry is [string, string] =>
              typeof entry[1] === 'string',
          ),
        )
      : {}

  if (
    !state.marksByArticle ||
    typeof state.marksByArticle !== 'object'
  ) {
    return { ...state, removedAtByMark }
  }

  const marksByArticle = Object.fromEntries(
    Object.entries(
      state.marksByArticle as Record<string, unknown>,
    ).map(([articleId, marks]) => [
      articleId,
      Array.isArray(marks)
        ? marks
            .map(migrateMark)
            .filter((mark): mark is LexemeMark => Boolean(mark))
        : [],
    ]),
  )

  return { ...state, marksByArticle, removedAtByMark }
}
