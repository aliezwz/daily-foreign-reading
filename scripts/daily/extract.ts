import { createHash } from 'node:crypto'
import { Readability } from '@mozilla/readability'
import { JSDOM } from 'jsdom'
import Parser from 'rss-parser'
import type { Topic } from '../../src/types'
import { extractWords } from '../../src/lib/text'
import type { DailySource } from './sources'

interface FeedItem {
  title?: string
  link?: string
  isoDate?: string
  pubDate?: string
  creator?: string
  content?: string
  contentSnippet?: string
  enclosure?: {
    url?: string
  }
}

export interface ArticleCandidate {
  source: DailySource
  title: string
  url: string
  publishedAt: string
  feedSummary: string
  imageUrl: string
  score: number
}

export interface ExtractedArticle {
  candidate: ArticleCandidate
  title: string
  authors: string[]
  dek: string
  url: string
  publishedAt: string
  imageUrl: string
  paragraphs: string[]
  wordCount: number
  topic: Topic
}

const parser = new Parser<Record<string, unknown>, FeedItem>({
  timeout: 25_000,
  headers: {
    'user-agent':
      'Mozilla/5.0 DailyReader/1.0 content preparation',
  },
})

async function fetchText(url: string, timeout = 30_000): Promise<string> {
  let lastError: unknown

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'user-agent':
            'Mozilla/5.0 DailyReader/1.0 content preparation',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeout),
      })
      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`)
      }
      return response.text()
    } catch (error) {
      lastError = error
      await new Promise((resolveDelay) =>
        setTimeout(resolveDelay, 700 * (attempt + 1)),
      )
    }
  }

  throw lastError
}

function keywordScore(
  text: string,
  source: DailySource,
): number {
  const normalized = text.toLowerCase()
  let score = 0

  for (const keyword of source.preferredKeywords) {
    if (normalized.includes(keyword.toLowerCase())) score += 3
  }
  for (const keyword of source.avoidKeywords) {
    if (normalized.includes(keyword.toLowerCase())) score -= 12
  }
  return score
}

function safeDate(item: FeedItem, fallbackDate: string): string {
  const value = item.isoDate ?? item.pubDate
  if (!value) return fallbackDate
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime())
    ? fallbackDate
    : parsed.toISOString().slice(0, 10)
}

function firstImageFromHtml(html: string): string {
  if (!html) return ''
  try {
    const dom = new JSDOM(html)
    return (
      dom.window.document
        .querySelector('img')
        ?.getAttribute('src') ?? ''
    )
  } catch {
    return ''
  }
}

export async function discoverCandidates(
  source: DailySource,
  fallbackDate: string,
  usedUrls: Set<string>,
): Promise<ArticleCandidate[]> {
  const feedXml = await fetchText(source.feedUrl)
  const feed = await parser.parseString(feedXml)

  return feed.items
    .filter((item) => item.title && item.link)
    .filter((item) => !usedUrls.has(item.link!))
    .map((item) => {
      const title = item.title!.replace(/\s+/g, ' ').trim()
      const summary = (
        item.contentSnippet ??
        item.content ??
        ''
      ).replace(/\s+/g, ' ')
      return {
        source,
        title,
        url: item.link!,
        publishedAt: safeDate(item, fallbackDate),
        feedSummary: summary,
        imageUrl:
          item.enclosure?.url ??
          firstImageFromHtml(item.content ?? ''),
        score: keywordScore(`${title} ${summary}`, source),
      }
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        right.publishedAt.localeCompare(left.publishedAt),
    )
}

function cleanParagraph(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*\[[^\]]{1,20}\]\s*/g, ' ')
    .trim()
}

function isBoilerplate(value: string): boolean {
  const text = value.toLowerCase()
  return [
    'sign up',
    'newsletter',
    'subscribe',
    'read more:',
    'listen to',
    'watch:',
    'support our',
    'donate',
    'share this',
    'follow us',
    'reuse this',
    'republish',
  ].some((phrase) => text.includes(phrase))
}

function detectTopic(text: string, fallback: Topic): Topic {
  const groups: Array<[Topic, string[]]> = [
    [
      'technology',
      [
        'technology',
        'artificial intelligence',
        'ai',
        'software',
        'digital',
        'robot',
        'algorithm',
        'computer',
        'internet',
        'scientific',
        'research',
      ],
    ],
    [
      'finance',
      [
        'economy',
        'economic',
        'business',
        'market',
        'trade',
        'finance',
        'financial',
        'investment',
        'company',
      ],
    ],
    [
      'culture',
      [
        'culture',
        'cultural',
        'art',
        'artist',
        'language',
        'history',
        'museum',
        'book',
        'music',
      ],
    ],
    [
      'history',
      ['history', 'historic', 'ancient', 'archive', 'century'],
    ],
  ]
  const normalized = text.toLowerCase()
  let bestTopic = fallback
  let bestScore = 0

  for (const [topic, keywords] of groups) {
    const score = keywords.reduce(
      (total, keyword) =>
        total +
        (new RegExp(
          `(?<![a-z])${keyword
            .toLowerCase()
            .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`,
        ).test(normalized)
          ? 1
          : 0),
      0,
    )
    if (score > bestScore) {
      bestTopic = topic
      bestScore = score
    }
  }

  return bestScore >= 2 ? bestTopic : fallback
}

export async function extractCandidate(
  candidate: ArticleCandidate,
): Promise<ExtractedArticle | null> {
  const html = await fetchText(candidate.url)
  const dom = new JSDOM(html, { url: candidate.url })
  const document = dom.window.document
  const ogImage =
    document
      .querySelector('meta[property="og:image"]')
      ?.getAttribute('content') ?? ''
  const publishedAt =
    document
      .querySelector('meta[property="article:published_time"]')
      ?.getAttribute('content') ??
    document
      .querySelector('meta[name="date"]')
      ?.getAttribute('content') ??
    candidate.publishedAt
  const article = new Readability(document, {
    charThreshold: 200,
  }).parse()
  if (!article?.content) return null

  const readableDom = new JSDOM(article.content)
  const paragraphValues = Array.from(
    readableDom.window.document.querySelectorAll('p'),
  )
    .map((paragraph) => cleanParagraph(paragraph.textContent ?? ''))
    .filter(
      (paragraph) =>
        paragraph.length >= 45 &&
        paragraph.length <= 1_500 &&
        !isBoilerplate(paragraph),
    )
    .filter(
      (paragraph, index, values) =>
        values.indexOf(paragraph) === index,
    )

  const paragraphs: string[] = []
  let wordCount = 0
  for (const paragraph of paragraphValues) {
    const nextCount = extractWords(paragraph).length
    if (paragraphs.length >= 5 && wordCount + nextCount > 900) {
      break
    }
    paragraphs.push(paragraph)
    wordCount += nextCount
    if (paragraphs.length >= 18) break
  }

  if (paragraphs.length < 5 || wordCount < 320) return null

  const title = cleanParagraph(article.title || candidate.title)
  const body = paragraphs.join(' ')
  const parsedDate = new Date(publishedAt)
  const date = Number.isNaN(parsedDate.getTime())
    ? candidate.publishedAt
    : parsedDate.toISOString().slice(0, 10)
  const byline = cleanParagraph(article.byline ?? '')
    .replace(/^by\s+/i, '')
    .trim()
  const authors = byline
    ? byline.split(/\s+and\s+|,\s*/).filter(Boolean)
    : [candidate.source.name]
  const imageUrl = ogImage || candidate.imageUrl

  return {
    candidate,
    title,
    authors,
    dek: cleanParagraph(
      article.excerpt || candidate.feedSummary,
    ),
    url: candidate.url,
    publishedAt: date,
    imageUrl,
    paragraphs,
    wordCount,
    topic: detectTopic(
      `${title} ${body}`,
      candidate.source.defaultTopic,
    ),
  }
}

export function buildArticleId(
  sourceId: string,
  title: string,
  url: string,
): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .split('-')
    .slice(0, 6)
    .join('-')
  const hash = createHash('sha1')
    .update(url)
    .digest('hex')
    .slice(0, 7)
  return `${sourceId}-${slug || 'article'}-${hash}`
}
