import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { DictionaryRecord } from '../src/types'
import { extractWords, normalizePhrase } from '../src/lib/text'
import { projectRoot, readAllEditions } from './content-files'

const editions = await readAllEditions()
const dictionary = JSON.parse(
  await readFile(
    resolve(projectRoot, 'src/data/dictionary.json'),
    'utf8',
  ),
) as Record<string, DictionaryRecord>

const errors: string[] = []
const articleIds = new Set<string>()
const paragraphIds = new Set<string>()

for (const edition of editions) {
  for (const article of edition.articles) {
    if (articleIds.has(article.id)) {
      errors.push(`文章 ID 重复：${article.id}`)
    }
    articleIds.add(article.id)

    for (const paragraph of article.paragraphs) {
      if (paragraphIds.has(paragraph.id)) {
        errors.push(`段落 ID 重复：${paragraph.id}`)
      }
      paragraphIds.add(paragraph.id)

      for (const token of extractWords(paragraph.en)) {
        if (!dictionary[token]) {
          errors.push(`${article.id}/${paragraph.id} 缺少词条：${token}`)
        }
      }
    }

    const normalizedArticle = normalizePhrase(
      article.paragraphs.map((paragraph) => paragraph.en).join(' '),
    )
    const phraseKeys = new Set<string>()
    for (const phrase of article.phrases) {
      const key = normalizePhrase(phrase.phrase)
      if (phraseKeys.has(key)) {
        errors.push(`${article.id} 词组重复：${phrase.phrase}`)
      }
      phraseKeys.add(key)

      if (!normalizedArticle.includes(key)) {
        errors.push(
          `${article.id} 的预置词组未在正文出现：${phrase.phrase}`,
        )
      }

      for (const token of extractWords(phrase.phrase)) {
        if (!dictionary[token]) {
          errors.push(
            `${article.id} 的词组 ${phrase.phrase} 缺少组成词词条：${token}`,
          )
        }
      }
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exit(1)
}

console.log(
  `内容校验通过：${editions.length} 期，${articleIds.size} 篇文章，${Object.keys(dictionary).length} 个词条。`,
)
