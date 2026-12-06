import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { JSDOM } from 'jsdom'
import { projectRoot } from '../content-files'

const cachePath = resolve(
  projectRoot,
  'tmp/daily-translation-cache.json',
)
const endpoint =
  'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t'
const googlePhraseEndpoint =
  'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=zh-CN'
const fallbackPhraseEndpoint =
  'https://api.mymemory.translated.net/get'

let cache: Record<string, string> | null = null
let saveQueue = Promise.resolve()
let requestQueue = Promise.resolve()
let lastRequestAt = 0
let cooldownUntil = 0

const minimumRequestGap = 450

async function queuedRequest<T>(task: () => Promise<T>): Promise<T> {
  const result = requestQueue.then(async () => {
    const wait = Math.max(
      0,
      minimumRequestGap - (Date.now() - lastRequestAt),
      cooldownUntil - Date.now(),
    )
    if (wait > 0) {
      await new Promise((resolveDelay) =>
        setTimeout(resolveDelay, wait),
      )
    }
    try {
      return await task()
    } finally {
      lastRequestAt = Date.now()
    }
  })
  requestQueue = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

function splitIntoChunks(text: string, maxLength = 4200): string[] {
  if (text.length <= maxLength) return [text]

  const sentences = text.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [text]
  const chunks: string[] = []
  let current = ''

  for (const sentence of sentences) {
    if (!current) {
      current = sentence
      continue
    }
    if (current.length + sentence.length <= maxLength) {
      current += sentence
      continue
    }
    chunks.push(current.trim())
    current = sentence
  }

  if (current.trim()) chunks.push(current.trim())
  return chunks
}

async function loadCache(): Promise<Record<string, string>> {
  if (cache) return cache
  try {
    cache = JSON.parse(
      await readFile(cachePath, 'utf8'),
    ) as Record<string, string>
  } catch {
    cache = {}
  }
  return cache
}

async function saveCache(
  translations: Record<string, string>,
): Promise<void> {
  await mkdir(dirname(cachePath), { recursive: true })
  await writeFile(
    cachePath,
    `${JSON.stringify(translations, null, 2)}\n`,
    'utf8',
  )
}

interface TranslationOptions {
  attempts?: number
  optional?: boolean
}

async function requestTranslation(
  text: string,
  options: TranslationOptions = {},
): Promise<string> {
  let lastError: unknown
  const attempts = options.attempts ?? 5

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      if (options.optional && Date.now() < cooldownUntil) {
        throw new Error('翻译服务处于冷却期')
      }
      const response = await queuedRequest(async () => {
        return fetch(endpoint, {
          method: 'POST',
          headers: {
            'content-type':
              'application/x-www-form-urlencoded;charset=UTF-8',
            'user-agent':
              'Mozilla/5.0 DailyReader/1.0 content preparation',
          },
          body: new URLSearchParams({ q: text }).toString(),
          signal: AbortSignal.timeout(30_000),
        })
      })

      if (!response.ok) {
        if (response.status === 429) {
          cooldownUntil = Date.now() + 8_000
          throw new Error('翻译服务请求过于频繁（429）')
        }
        throw new Error(
          `翻译服务返回 ${response.status} ${response.statusText}`,
        )
      }

      const payload = (await response.json()) as unknown
      if (!Array.isArray(payload) || !Array.isArray(payload[0])) {
        throw new Error('翻译服务返回了无法识别的数据')
      }

      const translated = payload[0]
        .map((segment) =>
          Array.isArray(segment) && typeof segment[0] === 'string'
            ? segment[0]
            : '',
        )
        .join('')
        .trim()

      if (!translated) throw new Error('翻译结果为空')
      return translated
    } catch (error) {
      lastError = error
      await new Promise((resolveDelay) =>
        setTimeout(resolveDelay, 1_800 * (attempt + 1)),
      )
    }
  }

  throw lastError
}

async function requestPhraseTranslation(
  text: string,
): Promise<string> {
  try {
    const response = await queuedRequest(async () =>
      fetch(
        `${googlePhraseEndpoint}&q=${encodeURIComponent(text)}`,
        {
          headers: {
            'user-agent':
              'Mozilla/5.0 DailyReader/1.0 content preparation',
          },
          signal: AbortSignal.timeout(20_000),
        },
      ),
    )
    if (response.ok) {
      const payload = (await response.json()) as unknown
      if (
        Array.isArray(payload) &&
        typeof payload[0] === 'string' &&
        payload[0].trim()
      ) {
        return payload[0].trim()
      }
    }
  } catch {
    // 主翻译端点失败时继续尝试备用服务。
  }

  const response = await queuedRequest(async () =>
    fetch(
      `${fallbackPhraseEndpoint}?q=${encodeURIComponent(
        text,
      )}&langpair=en%7Czh-CN`,
      {
        headers: {
          'user-agent':
            'Mozilla/5.0 DailyReader/1.0 content preparation',
        },
        signal: AbortSignal.timeout(20_000),
      },
    ),
  )
  if (!response.ok) {
    throw new Error(
      `词组翻译服务返回 ${response.status} ${response.statusText}`,
    )
  }

  const payload = (await response.json()) as {
    responseData?: {
      translatedText?: string
    }
  }
  const raw = payload.responseData?.translatedText?.trim() ?? ''
  if (!raw || /MYMEMORY WARNING/i.test(raw)) {
    throw new Error('词组翻译服务没有返回有效结果')
  }

  const dom = new JSDOM(`<p>${raw}</p>`)
  return dom.window.document.body.textContent?.trim() ?? raw
}

export async function translateEnglish(
  text: string,
  options: TranslationOptions = {},
): Promise<string> {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return ''

  const translations = await loadCache()
  const chunks = splitIntoChunks(normalized)
  const result: string[] = []

  for (const chunk of chunks) {
    const hash = createHash('sha256')
      .update(chunk)
      .digest('hex')
    if (!translations[hash]) {
      translations[hash] = await requestTranslation(
        chunk,
        options,
      )
      saveQueue = saveQueue.then(() => saveCache(translations))
      await saveQueue
    }
    result.push(translations[hash])
  }

  return result.join('')
}

export async function translatePhraseEnglish(
  text: string,
): Promise<string> {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return ''

  const translations = await loadCache()
  const hash = createHash('sha256')
    .update(`phrase:v2:${normalized}`)
    .digest('hex')
  if (!translations[hash]) {
    const translated = await requestPhraseTranslation(
      normalized,
    )
    translations[hash] = /\bbetween$/i.test(normalized)
      ? translated.replace(/之间$/, '')
      : translated
    saveQueue = saveQueue.then(() =>
      saveCache(translations),
    )
    await saveQueue
  }
  return translations[hash]
}
