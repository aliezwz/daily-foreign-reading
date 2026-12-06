import { editionsSchema } from './schema'
import type { Article, ArticleEdition } from '../types'

const editionModules = import.meta.glob('./editions/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>
const overrideModules = import.meta.glob(
  './editions-overrides/*.json',
  {
    eager: true,
    import: 'default',
  },
) as Record<string, unknown>

function parseEditions(
  modules: Record<string, unknown>,
): ArticleEdition[] {
  return editionsSchema.parse(
    Object.entries(modules)
      .sort(([left], [right]) => left.localeCompare(right))
      .flatMap(([, edition]) =>
        Array.isArray(edition) ? edition : [edition],
      ),
  )
}

// 自动加载全部期次，新增每日内容后无需再手工修改入口文件。
const editionsByDate = new Map<string, ArticleEdition>()
for (const edition of parseEditions(editionModules)) {
  editionsByDate.set(edition.date, edition)
}
// 修订同日期内容时保留原文件，并让覆盖版优先展示。
for (const edition of parseEditions(overrideModules)) {
  editionsByDate.set(edition.date, edition)
}

export const editions: ArticleEdition[] = [
  ...editionsByDate.values(),
].sort((left, right) =>
  left.date.localeCompare(right.date),
)

export const latestEdition = [...editions].sort((a, b) =>
  b.date.localeCompare(a.date),
)[0]

export function resolveEdition(date = new Date()): {
  edition: ArticleEdition
  isLatestFallback: boolean
} {
  const localDate = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
  const exact = editions.find((edition) => edition.date === localDate)
  return {
    edition: exact ?? latestEdition,
    isLatestFallback: !exact,
  }
}

export function findEdition(date: string): ArticleEdition | undefined {
  return editions.find((edition) => edition.date === date)
}

export function findArticle(
  date: string,
  articleId: string,
): { edition: ArticleEdition; article: Article } | undefined {
  const edition = findEdition(date)
  const article = edition?.articles.find((item) => item.id === articleId)
  return edition && article ? { edition, article } : undefined
}
