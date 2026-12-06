import { describe, expect, it } from 'vitest'
import { migrateLearningState } from './storage-migration'

describe('本地学习数据迁移', () => {
  it('把旧版单词标记迁移为 LexemeMark', () => {
    const migrated = migrateLearningState({
      marksByArticle: {
        'article-1': [
          {
            token: 'business',
            lemma: 'business',
            context: 'A business story.',
            markedAt: '2026-12-06T08:00:00.000Z',
          },
        ],
      },
    }) as {
      marksByArticle: Record<string, Array<Record<string, string>>>
    }

    expect(migrated.marksByArticle['article-1'][0]).toMatchObject({
      kind: 'word',
      text: 'business',
      normalized: 'business',
      lemma: 'business',
    })
  })
})
