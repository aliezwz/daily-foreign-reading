import type { LexemeMark } from '../types'

const separator = '\u001f'

export function getMarkKey(
  articleId: string,
  mark: Pick<LexemeMark, 'kind' | 'normalized'>,
): string {
  return [articleId, mark.kind, mark.normalized].join(separator)
}
