import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { LexemeKind, LexemeMark } from '../types'
import type { LearningSnapshot } from '../lib/learning-sync'
import { getMarkKey } from '../lib/mark-key'
import { migrateLearningState } from '../lib/storage-migration'

interface LearningState {
  activeArticleByDate: Record<string, string>
  marksByArticle: Record<string, LexemeMark[]>
  removedAtByMark: Record<string, string>
  showTranslation: boolean
  mobileView: 'original' | 'translation'
  fontScale: number
  setActiveArticle: (date: string, articleId: string) => void
  toggleLexeme: (articleId: string, lexeme: LexemeMark) => void
  removeLexeme: (
    articleId: string,
    kind: LexemeKind,
    normalized: string,
  ) => void
  applyLearningSnapshot: (snapshot: LearningSnapshot) => void
  setShowTranslation: (visible: boolean) => void
  setMobileView: (view: 'original' | 'translation') => void
  increaseFontScale: () => void
  decreaseFontScale: () => void
}

export const useLearningStore = create<LearningState>()(
  persist(
    (set, get) => ({
      activeArticleByDate: {},
      marksByArticle: {},
      removedAtByMark: {},
      showTranslation: true,
      mobileView: 'original',
      fontScale: 1,
      setActiveArticle: (date, articleId) =>
        set((state) => ({
          activeArticleByDate: {
            ...state.activeArticleByDate,
            [date]: articleId,
          },
        })),
      toggleLexeme: (articleId, lexeme) => {
        const existing = get().marksByArticle[articleId] ?? []
        const key = getMarkKey(articleId, lexeme)
        const isAlreadyMarked = existing.some(
          (mark) =>
            mark.kind === lexeme.kind &&
            mark.normalized === lexeme.normalized,
        )
        const nextMarks = isAlreadyMarked
          ? existing.filter(
              (mark) =>
                mark.kind !== lexeme.kind ||
                mark.normalized !== lexeme.normalized,
            )
          : [...existing, lexeme]

        set((state) => {
          const removedAtByMark = { ...state.removedAtByMark }
          if (isAlreadyMarked) {
            removedAtByMark[key] = new Date().toISOString()
          } else {
            delete removedAtByMark[key]
          }

          return {
            marksByArticle: {
              ...state.marksByArticle,
              [articleId]: nextMarks,
            },
            removedAtByMark,
          }
        })
      },
      removeLexeme: (articleId, kind, normalized) => {
        set((state) => {
          const key = getMarkKey(articleId, { kind, normalized })
          return {
            marksByArticle: {
              ...state.marksByArticle,
              [articleId]: (
                state.marksByArticle[articleId] ?? []
              ).filter(
                (mark) =>
                  mark.kind !== kind ||
                  mark.normalized !== normalized,
              ),
            },
            removedAtByMark: {
              ...state.removedAtByMark,
              [key]: new Date().toISOString(),
            },
          }
        })
      },
      applyLearningSnapshot: (snapshot) =>
        set({
          marksByArticle: snapshot.marksByArticle,
          removedAtByMark: snapshot.removedAtByMark,
        }),
      setShowTranslation: (visible) =>
        set({ showTranslation: visible }),
      setMobileView: (mobileView) => set({ mobileView }),
      increaseFontScale: () =>
        set((state) => ({
          fontScale: Math.min(1.16, state.fontScale + 0.08),
        })),
      decreaseFontScale: () =>
        set((state) => ({
          fontScale: Math.max(0.9, state.fontScale - 0.08),
        })),
    }),
    {
      name: 'daily-reader:v1',
      version: 3,
      storage: createJSONStorage(() => localStorage),
      migrate: (persistedState) =>
        migrateLearningState(persistedState),
      partialize: (state) => ({
        activeArticleByDate: state.activeArticleByDate,
        marksByArticle: state.marksByArticle,
        removedAtByMark: state.removedAtByMark,
        showTranslation: state.showTranslation,
        mobileView: state.mobileView,
        fontScale: state.fontScale,
      }),
    },
  ),
)
