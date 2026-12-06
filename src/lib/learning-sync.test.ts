import { describe, expect, it } from 'vitest'
import type { LexemeMark } from '../types'
import {
  mergeLearningSnapshots,
  normalizeSyncCode,
  type LearningSnapshot,
} from './learning-sync'

function mark(
  token: string,
  markedAt: string,
): LexemeMark {
  return {
    kind: 'word',
    text: token,
    normalized: token,
    lemma: token,
    context: `${token} appears here.`,
    markedAt,
  }
}

function snapshot(
  marks: LexemeMark[],
  removedAtByMark: Record<string, string> = {},
): LearningSnapshot {
  return {
    marksByArticle: { article: marks },
    removedAtByMark,
  }
}

describe('跨设备学习记录合并', () => {
  it('保留两台设备新增的生词', () => {
    const merged = mergeLearningSnapshots([
      snapshot([
        mark('policy', '2026-12-06T08:00:00.000Z'),
      ]),
      snapshot([
        mark('economy', '2026-12-06T09:00:00.000Z'),
      ]),
    ])

    expect(
      merged.marksByArticle.article.map((item) => item.normalized),
    ).toEqual(['policy', 'economy'])
  })

  it('较新的删除记录不会再被旧设备恢复', () => {
    const existing = mark(
      'policy',
      '2026-12-06T08:00:00.000Z',
    )
    const merged = mergeLearningSnapshots([
      snapshot([existing]),
      snapshot(
        [],
        {
          'article\u001fword\u001fpolicy':
            '2026-12-06T09:00:00.000Z',
        },
      ),
    ])

    expect(merged.marksByArticle.article ?? []).toEqual([])
    expect(merged.removedAtByMark).toHaveProperty(
      'article\u001fword\u001fpolicy',
    )
  })

  it('重新标记会覆盖更早的删除记录', () => {
    const merged = mergeLearningSnapshots([
      snapshot(
        [],
        {
          'article\u001fword\u001fpolicy':
            '2026-12-06T09:00:00.000Z',
        },
      ),
      snapshot([
        mark('policy', '2026-12-06T10:00:00.000Z'),
      ]),
    ])

    expect(merged.marksByArticle.article).toHaveLength(1)
    expect(merged.removedAtByMark).not.toHaveProperty(
      'article\u001fword\u001fpolicy',
    )
  })

  it('同步码忽略空格、连字符和大小写', () => {
    expect(normalizeSyncCode('abcd-ef12 3456')).toBe(
      'ABCDEF123456',
    )
  })
})
