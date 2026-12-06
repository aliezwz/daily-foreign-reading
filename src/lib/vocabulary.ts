import { editions } from '../content'
import type {
  LexemeMark,
  VocabularyItem,
  VocabularySource,
} from '../types'
import { resolveLexemeDefinition } from './lexeme'

const articleIndex = new Map(
  editions.flatMap((edition) =>
    edition.articles.map((article) => ({
      edition,
      article,
    })),
  ).map((item) => [item.article.id, item]),
)

export function deriveVocabulary(
  marksByArticle: Record<string, LexemeMark[]>,
): VocabularyItem[] {
  const grouped = new Map<string, VocabularyItem>()

  for (const [articleId, marks] of Object.entries(marksByArticle)) {
    const item = articleIndex.get(articleId)
    if (!item) continue

    for (const mark of marks) {
      const resolution = resolveLexemeDefinition(
        item.article,
        mark.text,
        mark.context,
      )
      if (!resolution) continue

      const source: VocabularySource = {
        articleId,
        kind: resolution.kind,
        text: resolution.text,
        normalized: resolution.normalized,
        articleTitle: item.article.titleEn,
        articleTitleZh: item.article.titleZh,
        source: item.article.source,
        editionDate: item.edition.date,
        context: mark.context,
        markedAt: mark.markedAt,
      }
      const groupKey = `${resolution.kind}:${resolution.normalized}`
      const existing = grouped.get(groupKey)

      if (existing) {
        existing.sources.push(source)
        if (mark.markedAt < existing.firstMarkedAt) {
          existing.firstMarkedAt = mark.markedAt
        }
      } else {
        grouped.set(groupKey, {
          kind: resolution.kind,
          text: resolution.text,
          normalized: resolution.normalized,
          lemma: resolution.lemma,
          phonetic: resolution.phonetic,
          partOfSpeech: resolution.partOfSpeech,
          zhMeaning: resolution.zhMeaning,
          enDefinition: resolution.enDefinition,
          resolved: resolution.resolved,
          components: resolution.components,
          firstMarkedAt: mark.markedAt,
          sources: [source],
        })
      }
    }
  }

  return [...grouped.values()].sort((a, b) =>
    a.text.localeCompare(b.text),
  )
}
