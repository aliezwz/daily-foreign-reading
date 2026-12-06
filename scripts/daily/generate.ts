import { execFileSync } from 'node:child_process'
import {
  access,
  mkdir,
  rename,
  writeFile,
} from 'node:fs/promises'
import { resolve } from 'node:path'
import { editionsSchema } from '../../src/content/schema'
import type {
  Article,
  ArticleEdition,
  Topic,
} from '../../src/types'
import {
  editionsDir,
  formatLocalDate,
  projectRoot,
  readAllEditions,
} from '../content-files'
import {
  buildArticleId,
  discoverCandidates,
  extractCandidate,
  type ArticleCandidate,
  type ExtractedArticle,
} from './extract'
import { buildArticlePhrases } from './phrases'
import { dailySources, type DailySource } from './sources'
import { translateEnglish } from './translate'

const topicLabels: Record<Topic, string> = {
  finance: '商业与经济',
  technology: '科技与创新',
  culture: '文化与生活',
  history: '历史与人文',
  society: '社会与公共议题',
}

const fallbackImages: Record<Topic, string> = {
  finance: '/images/hainan-trade.svg',
  technology: '/images/biopharma.svg',
  culture: '/images/calligraphy.svg',
  history: '/images/calligraphy.svg',
  society: '/images/calligraphy.svg',
}

interface GenerateOptions {
  date: string
  force: boolean
  articleLimit: number
  preview: boolean
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

function difficultyFor(wordCount: number): string {
  if (wordCount >= 780) return '雅思 7.5 · 托福 102'
  if (wordCount >= 620) return '雅思 7.0 · 托福 96'
  return '雅思 6.5 · 托福 85'
}

function firstSentence(text: string, maxLength = 260): string {
  const sentence =
    text.match(/[^.!?]+(?:[.!?]+|$)/)?.[0]?.trim() ?? text
  return sentence.length > maxLength
    ? `${sentence.slice(0, maxLength).replace(/\s+\S*$/, '')}…`
    : sentence
}

async function prepareArticles(
  sources: DailySource[],
  date: string,
  limit: number,
  usedUrls: Set<string>,
): Promise<ExtractedArticle[]> {
  const queues = await Promise.all(
    sources.map(async (source) => {
      try {
        return {
          source,
          candidates: (
            await discoverCandidates(source, date, usedUrls)
          ).slice(0, 8),
        }
      } catch (error) {
        console.warn(
          `${source.nameZh} 订阅源读取失败：${String(error)}`,
        )
        return { source, candidates: [] as ArticleCandidate[] }
      }
    }),
  )

  const selected: ExtractedArticle[] = []
  const attemptedUrls = new Set<string>()

  for (const queue of queues) {
    for (const candidate of queue.candidates) {
      if (attemptedUrls.has(candidate.url)) continue
      attemptedUrls.add(candidate.url)
      try {
        const article = await extractCandidate(candidate)
        if (!article) continue
        selected.push(article)
        usedUrls.add(article.url)
        break
      } catch (error) {
        console.warn(
          `文章提取失败：${candidate.url}（${String(error)}）`,
        )
      }
    }
    if (selected.length >= limit) break
  }

  if (selected.length < limit) {
    const remaining = queues
      .flatMap((queue) => queue.candidates)
      .filter((candidate) => !attemptedUrls.has(candidate.url))
      .sort((left, right) => right.score - left.score)

    for (const candidate of remaining) {
      attemptedUrls.add(candidate.url)
      try {
        const article = await extractCandidate(candidate)
        if (!article) continue
        selected.push(article)
        usedUrls.add(article.url)
      } catch (error) {
        console.warn(
          `备用文章提取失败：${candidate.url}（${String(error)}）`,
        )
      }
      if (selected.length >= limit) break
    }
  }

  return selected.slice(0, limit)
}

function sourcesForDate(date: string): DailySource[] {
  const dayNumber = Math.floor(
    new Date(`${date}T00:00:00`).getTime() / 86_400_000,
  )
  const offset =
    ((dayNumber % dailySources.length) + dailySources.length) %
    dailySources.length
  return [
    ...dailySources.slice(offset),
    ...dailySources.slice(0, offset),
  ]
}

async function buildArticle(
  extracted: ExtractedArticle,
  existingTitles: Set<string>,
): Promise<Article> {
  const articleId = buildArticleId(
    extracted.candidate.source.id,
    extracted.title,
    extracted.url,
  )
  const sourceTitle = extracted.title.replace(
    /[.!?]+$/,
    '',
  )
  existingTitles.add(sourceTitle.toLowerCase())

  const dekEn = firstSentence(
    extracted.dek || extracted.paragraphs[0],
  )
  const [titleZh, dekZh, translatedParagraphs, phrases] =
    await Promise.all([
      translateEnglish(extracted.title),
      translateEnglish(dekEn),
      (async () => {
        const values: string[] = []
        for (const paragraph of extracted.paragraphs) {
          values.push(await translateEnglish(paragraph))
        }
        return values
      })(),
      buildArticlePhrases(
        extracted.paragraphs.join(' '),
        extracted.title,
      ),
    ])

  return {
    id: articleId,
    source: extracted.candidate.source.name,
    authors:
      extracted.authors.length > 0
        ? extracted.authors
        : [extracted.candidate.source.name],
    sourceUrl: extracted.url,
    publishedAt: extracted.publishedAt,
    titleEn: extracted.title,
    titleZh,
    dekEn,
    dekZh,
    topic: extracted.topic,
    topicLabel: topicLabels[extracted.topic],
    difficulty: difficultyFor(extracted.wordCount),
    wordCount: extracted.wordCount,
    readingMinutes: Math.max(
      8,
      Math.ceil(extracted.wordCount / 28),
    ),
    image:
      extracted.imageUrl ||
      fallbackImages[extracted.topic],
    imageAlt: `来自 ${extracted.candidate.source.nameZh} 的编辑配图`,
    imageCredit: extracted.candidate.source.name,
    paragraphs: extracted.paragraphs.map((en, index) => ({
      id: `${articleId}-p${index + 1}`,
      en,
      zh: translatedParagraphs[index],
    })),
    phrases,
  }
}

async function issueLabel(date: string): Promise<string> {
  const editions = await readAllEditions()
  const earlierDates = new Set(
    editions
      .map((edition) => edition.date)
      .filter((editionDate) => editionDate < date),
  )
  return `第 ${String(earlierDates.size + 1).padStart(2, '0')} 期`
}

function runCommand(script: string): void {
  const tsxCli = resolve(
    projectRoot,
    'node_modules/tsx/dist/cli.mjs',
  )
  execFileSync(
    process.execPath,
    [tsxCli, resolve(projectRoot, script)],
    {
      cwd: projectRoot,
      stdio: 'inherit',
    },
  )
}

export async function generateDailyEdition(
  options: GenerateOptions,
): Promise<ArticleEdition> {
  const targetPath = resolve(
    editionsDir,
    `${options.date}.json`,
  )
  if (
    !options.preview &&
    !options.force &&
    (await fileExists(targetPath))
  ) {
    throw new Error(
      `${options.date} 的内容已经存在；如需重建，请显式使用 --force。`,
    )
  }

  const existingEditions = (await readAllEditions()).filter(
    (edition) => edition.date !== options.date,
  )
  const usedUrls = new Set(
    existingEditions.flatMap((edition) =>
      edition.articles.map((article) => article.sourceUrl),
    ),
  )
  const extractedArticles = await prepareArticles(
    sourcesForDate(options.date),
    options.date,
    Math.min(3, Math.max(1, options.articleLimit)),
    usedUrls,
  )
  if (extractedArticles.length === 0) {
    throw new Error(
      '没有找到可用的新文章；旧内容保持不变。',
    )
  }

  const existingTitles = new Set<string>()
  const articles: Article[] = []
  for (const extracted of extractedArticles) {
    try {
      articles.push(
        await buildArticle(extracted, existingTitles),
      )
    } catch (error) {
      console.warn(
        `文章翻译失败，已跳过：${extracted.title}（${String(error)}）`,
      )
    }
  }
  if (articles.length === 0) {
    throw new Error('文章翻译全部失败；旧内容保持不变。')
  }

  const sourceNames = [
    ...new Set(
      extractedArticles.map(
        (article) => article.candidate.source.nameZh,
      ),
    ),
  ]
  const edition: ArticleEdition = {
    date: options.date,
    issueLabel: await issueLabel(options.date),
    curatorNote: `今天从${sourceNames.join('、')}选入 ${articles.length} 篇文章，覆盖${[
      ...new Set(articles.map((article) => article.topicLabel)),
    ].join('、')}等主题。`,
    articles,
  }
  editionsSchema.parse([edition])

  if (options.preview) {
    const previewDir = resolve(
      projectRoot,
      'tmp/daily-preview',
    )
    await mkdir(previewDir, { recursive: true })
    await writeFile(
      resolve(previewDir, `${options.date}.json`),
      `${JSON.stringify([edition], null, 2)}\n`,
      'utf8',
    )
    return edition
  }

  await mkdir(editionsDir, { recursive: true })
  const temporaryPath = `${targetPath}.tmp`
  await writeFile(
    temporaryPath,
    `${JSON.stringify([edition], null, 2)}\n`,
    'utf8',
  )
  await rename(temporaryPath, targetPath)

  // 生成完成后立即刷新词典并做结构校验，避免坏内容进入页面。
  runCommand('scripts/build-dictionary.ts')
  runCommand('scripts/validate-content.ts')

  return edition
}

export function resolveGenerateOptions(
  args: string[],
): GenerateOptions {
  const dateIndex = args.indexOf('--date')
  const limitIndex = args.indexOf('--limit')
  const requestedDate =
    dateIndex >= 0 ? args[dateIndex + 1] : undefined
  const requestedLimit =
    limitIndex >= 0 ? Number(args[limitIndex + 1]) : 3

  return {
    date:
      requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
        ? requestedDate
        : formatLocalDate(),
    force: args.includes('--force'),
    articleLimit: Number.isFinite(requestedLimit)
      ? requestedLimit
      : 3,
    preview: args.includes('--preview'),
  }
}
