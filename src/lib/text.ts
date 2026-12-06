import type { LexemeMark } from '../types'

const WORD_PATTERN =
  /[A-Za-z]+(?:['’][A-Za-z]+)*(?:-[A-Za-z]+(?:['’][A-Za-z]+)*)*/g

export function normalizeToken(token: string): string {
  const normalized = token.toLowerCase().replaceAll('’', "'")
  return normalized.endsWith("'s") ? normalized.slice(0, -2) : normalized
}

export function extractWords(text: string): string[] {
  return Array.from(text.matchAll(WORD_PATTERN), ([word]) => normalizeToken(word))
}

export function normalizePhrase(text: string): string {
  return extractWords(text).join(' ')
}

export function cleanSelectedText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[^A-Za-z]+/, '')
    .replace(/[^A-Za-z.'’]+$/, '')
}

export function getContextSentence(text: string, token: string): string {
  const sentences = text.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [text]
  return (
    sentences.find((sentence) =>
      extractWords(sentence).includes(normalizeToken(token)),
    )?.trim() ?? text
  )
}

export interface TextFragment {
  text: string
  token?: string
}

export function splitText(text: string): TextFragment[] {
  const fragments: TextFragment[] = []
  let cursor = 0

  for (const match of text.matchAll(WORD_PATTERN)) {
    const start = match.index ?? 0
    if (start > cursor) {
      fragments.push({ text: text.slice(cursor, start) })
    }
    fragments.push({
      text: match[0],
      token: normalizeToken(match[0]),
    })
    cursor = start + match[0].length
  }

  if (cursor < text.length) {
    fragments.push({ text: text.slice(cursor) })
  }

  return fragments
}

export interface HighlightSegment {
  text: string
  start: number
  mark?: LexemeMark
}

interface HighlightRange {
  start: number
  end: number
  mark: LexemeMark
  priority: number
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function findMarkRanges(
  text: string,
  mark: LexemeMark,
): HighlightRange[] {
  const words = extractWords(mark.text)
  if (words.length === 0) return []

  const ranges: HighlightRange[] = []
  if (mark.kind === 'phrase') {
    const pattern = new RegExp(
      `(?<![A-Za-z])${words.map(escapeRegExp).join('\\s+')}(?![A-Za-z])`,
      'gi',
    )
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0
      ranges.push({
        start,
        end: start + match[0].length,
        mark,
        priority: 2,
      })
    }
    return ranges
  }

  for (const match of text.matchAll(WORD_PATTERN)) {
    if (normalizeToken(match[0]) !== mark.normalized) continue
    const start = match.index ?? 0
    ranges.push({
      start,
      end: start + match[0].length,
      mark,
      priority: 1,
    })
  }
  return ranges
}

export function buildHighlightSegments(
  text: string,
  marks: LexemeMark[],
): HighlightSegment[] {
  const ranges = marks
    .flatMap((mark) => findMarkRanges(text, mark))
    .sort(
      (a, b) =>
        b.priority - a.priority ||
        b.end - b.start - (a.end - a.start) ||
        a.start - b.start,
    )
  const selectedRanges: HighlightRange[] = []

  for (const range of ranges) {
    const overlaps = selectedRanges.some(
      (selected) =>
        range.start < selected.end && range.end > selected.start,
    )
    if (!overlaps) selectedRanges.push(range)
  }

  selectedRanges.sort((a, b) => a.start - b.start)
  const segments: HighlightSegment[] = []
  let cursor = 0

  for (const range of selectedRanges) {
    if (range.start > cursor) {
      segments.push({
        text: text.slice(cursor, range.start),
        start: cursor,
      })
    }
    segments.push({
      text: text.slice(range.start, range.end),
      start: range.start,
      mark: range.mark,
    })
    cursor = range.end
  }

  if (cursor < text.length) {
    segments.push({
      text: text.slice(cursor),
      start: cursor,
    })
  }

  return segments
}
