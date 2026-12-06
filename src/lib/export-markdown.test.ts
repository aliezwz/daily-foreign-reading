import { describe, expect, it } from 'vitest'
import { latestEdition } from '../content'
import { buildMarkdown } from './export-markdown'
import { deriveVocabulary } from './vocabulary'

describe('Markdown 学习稿', () => {
  it('包含文章、双语正文和生词表', () => {
    const article = latestEdition.articles[0]
    const vocabulary = deriveVocabulary({
      [article.id]: [
        {
          kind: 'word',
          text: 'businesses',
          normalized: 'businesses',
          lemma: 'business',
          context: article.paragraphs[0].en,
          markedAt: '2026-12-06T08:00:00.000Z',
        },
      ],
    })
    const markdown = buildMarkdown(
      article,
      latestEdition.date,
      vocabulary,
    )

    expect(markdown).toContain(`# ${article.titleEn}`)
    expect(markdown).toContain('## 中文译文')
    expect(markdown).toContain('## 生词记录')
    expect(markdown).toContain('| businesses |')
    expect(markdown).toContain(article.sourceUrl)
  })
})
