import nlp from 'compromise'
import { JSDOM } from 'jsdom'
import type { PhraseDefinition } from '../../src/types'
import {
  extractWords,
  normalizePhrase,
} from '../../src/lib/text'
import { translatePhraseEnglish } from './translate'

const leadingDeterminer =
  /^(?:the|a|an|this|that|these|those|our|their|its|his|her|some|many|more|most|other|another|such)\s+/i
const ignoredPhrases = new Set([
  'people',
  'world',
  'years',
  'year',
  'time',
  'new research',
  'new study',
  'study authors',
  'researchers say',
  'men and women',
  'women and men',
  'people around the world',
])
const numberWord =
  /^(?:one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million|billion)\b/i

function cleanPhrase(value: string): string {
  return value
    .replace(leadingDeterminer, '')
    .replace(/[’']s\b/gi, '')
    .replace(/[—–]+/g, ' ')
    .replace(/[.,;:!?()[\]{}“”"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function getSentence(text: string, phrase: string): string {
  const sentences = text.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [text]
  return (
    sentences.find(
      (sentence) =>
        normalizePhrase(sentence).includes(normalizePhrase(phrase)),
    )?.trim() ?? text.slice(0, 260)
  )
}

function countOccurrences(text: string, phrase: string): number {
  const haystack = ` ${normalizePhrase(text)} `
  const needle = ` ${normalizePhrase(phrase)} `
  let count = 0
  let cursor = 0

  while (cursor < haystack.length) {
    const index = haystack.indexOf(needle, cursor)
    if (index < 0) break
    count += 1
    cursor = index + needle.length
  }

  return count
}

function extractCandidates(text: string): string[] {
  const candidates = new Set<string>()

  for (const sentence of text.match(/[^.!?]+(?:[.!?]+|$)/g) ?? []) {
    const doc = nlp(sentence)
    const nounPhrases = doc.nouns().out('array') as string[]
    const verbParticlePhrases = doc
      .match('#Verb #Preposition')
      .out('array') as string[]

    for (const candidate of [
      ...nounPhrases,
      ...verbParticlePhrases,
    ]) {
      const phrase = cleanPhrase(candidate)
      const words = extractWords(phrase)
      if (
        words.length < 2 ||
        words.length > 4 ||
        phrase.length < 7 ||
        phrase.length > 58 ||
        /\d/.test(phrase) ||
        /[’']/.test(phrase) ||
        numberWord.test(phrase) ||
        /^(?:of|in|to|for|with|and|on|as|during|from)\b/.test(
          phrase,
        ) ||
        /\b(?:of|in|to|for|with|and|on|as|during|from)$/.test(
          phrase,
        ) ||
        ignoredPhrases.has(phrase)
      ) {
        continue
      }
      candidates.add(phrase)
    }
  }

  return [...candidates]
}

function scorePhrase(
  phrase: string,
  articleText: string,
  title: string,
): number {
  const words = extractWords(phrase)
  const frequency = countOccurrences(articleText, phrase)
  const titleBoost = normalizePhrase(title).includes(phrase) ? 4 : 0
  const usefulWordCount = words.filter(
    (word) => word.length >= 5,
  ).length
  return (
    frequency * 3 +
    titleBoost +
    usefulWordCount * 2 +
    words.length
  )
}

function candidatesOverlap(left: string, right: string): boolean {
  const leftWords = extractWords(left)
  const rightWords = extractWords(right)
  const leftText = ` ${leftWords.join(' ')} `
  const rightText = ` ${rightWords.join(' ')} `
  return leftText.includes(rightText) || rightText.includes(leftText)
}

async function lookupEnglishDefinition(
  phrase: string,
): Promise<string> {
  try {
    const response = await fetch(
      `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(
        phrase,
      )}`,
      {
        headers: {
          'user-agent':
            'Mozilla/5.0 DailyReader/1.0 content preparation',
        },
        signal: AbortSignal.timeout(12_000),
      },
    )
    if (!response.ok) return ''

    const payload = (await response.json()) as {
      en?: Array<{
        definitions?: Array<{ definition?: string }>
      }>
    }
    const rawDefinition =
      payload.en
        ?.flatMap((entry) => entry.definitions ?? [])
        .map((entry) => entry.definition ?? '')
        .find(Boolean) ?? ''
    if (!rawDefinition) return ''

    const dom = new JSDOM(`<p>${rawDefinition}</p>`)
    return dom.window.document.body.textContent?.trim() ?? ''
  } catch {
    return ''
  }
}

export async function buildArticlePhrases(
  articleText: string,
  title: string,
  limit = 9,
): Promise<PhraseDefinition[]> {
  const ranked = extractCandidates(articleText)
    .filter((phrase) => {
      const words = extractWords(phrase)
      const frequency = countOccurrences(articleText, phrase)
      const titleBoost = normalizePhrase(title).includes(phrase)
      return words.length <= 2 || frequency >= 2 || titleBoost
    })
    .map((phrase) => ({
      phrase,
      score: scorePhrase(phrase, articleText, title),
    }))
    .sort(
      (left, right) =>
        right.score - left.score ||
        right.phrase.length - left.phrase.length,
    )

  const selected: string[] = []
  for (const candidate of ranked) {
    if (
      selected.some((phrase) =>
        candidatesOverlap(phrase, candidate.phrase),
      )
    ) {
      continue
    }
    selected.push(candidate.phrase)
    if (selected.length >= limit) break
  }

  const definitions: PhraseDefinition[] = []
  for (const phrase of selected) {
    try {
      const [zhMeaning, englishDefinition] = await Promise.all([
        translatePhraseEnglish(phrase),
        lookupEnglishDefinition(phrase),
      ])
      definitions.push({
        phrase,
        zhMeaning,
        enDefinition:
          englishDefinition ||
          `A multi-word expression used in this article: “${getSentence(
            articleText,
            phrase,
          )}”`,
        example: getSentence(articleText, phrase),
      })
    } catch (error) {
      console.warn(
        `词组翻译失败，已跳过“${phrase}”：${String(error)}`,
      )
    }
  }

  return definitions
}
