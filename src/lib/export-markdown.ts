import type { Article, VocabularyItem } from '../types'

function formatDate(date: string): string {
  return date.replaceAll('-', '.')
}

export function buildMarkdown(
  article: Article,
  editionDate: string,
  vocabulary: VocabularyItem[],
): string {
  const lines = [
    `# ${article.titleEn}`,
    '',
    `> ${article.titleZh}`,
    '',
    `- 来源：${article.source}`,
    `- 日期：${formatDate(editionDate)}`,
    `- 主题：${article.topicLabel}`,
    `- 原文：[${article.sourceUrl}](${article.sourceUrl})`,
    '',
    '## English',
    '',
  ]

  for (const paragraph of article.paragraphs) {
    lines.push(paragraph.en, '')
  }

  lines.push('## 中文译文', '')
  for (const paragraph of article.paragraphs) {
    lines.push(paragraph.zh, '')
  }

  lines.push('## 生词记录', '')
  if (vocabulary.length === 0) {
    lines.push('本篇文章尚未标记生词。')
  } else {
    lines.push(
      '| 单词 | 音标 | 词性 | 释义 | 来源 |',
      '| --- | --- | --- | --- | --- |',
    )
    for (const item of vocabulary) {
      const sourceDates = [
        ...new Set(item.sources.map((source) => source.editionDate)),
      ].join('、')
      lines.push(
        `| ${item.text} | ${item.phonetic || '—'} | ${item.partOfSpeech} | ${item.zhMeaning.replaceAll('|', '\\|')} | ${sourceDates} |`,
      )
    }

    lines.push('', '### 语境摘录', '')
    for (const item of vocabulary) {
      lines.push(`**${item.text}**`, '')
      for (const source of item.sources) {
        lines.push(`- ${source.context}`, '')
      }
    }
  }

  return lines.join('\n').trimEnd() + '\n'
}

export function downloadMarkdown(
  article: Article,
  editionDate: string,
  vocabulary: VocabularyItem[],
): void {
  const markdown = buildMarkdown(article, editionDate, vocabulary)
  const blob = new Blob([markdown], {
    type: 'text/markdown;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  const safeTitle = article.titleEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  anchor.href = url
  anchor.download = `${editionDate}_${safeTitle}.md`
  anchor.click()
  URL.revokeObjectURL(url)
}
