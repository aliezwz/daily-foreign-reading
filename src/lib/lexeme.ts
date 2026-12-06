import type {
  Article,
  DictionaryRecord,
  PhraseDefinition,
  SelectedLexeme,
} from '../types'
import phraseDictionaryData from '../data/phrase-dictionary.json'
import { getDictionaryEntry } from './dictionary'
import {
  cleanSelectedText,
  extractWords,
  normalizePhrase,
  normalizeToken,
} from './text'

export type LexemeResolution = Omit<
  SelectedLexeme,
  'rect' | 'paragraphId'
>

const phraseDictionary = phraseDictionaryData as Record<
  string,
  PhraseDefinition
>

export function findPhraseDefinition(
  article: Article,
  normalizedText: string,
): PhraseDefinition | undefined {
  const articlePhrase = article.phrases.find((phrase) =>
    [phrase.phrase, ...(phrase.aliases ?? [])].some(
      (candidate) => normalizePhrase(candidate) === normalizedText,
    ),
  )
  if (articlePhrase) return articlePhrase

  return phraseDictionary[normalizedText]
}

export function resolveLexemeDefinition(
  article: Article,
  rawText: string,
  context: string,
): LexemeResolution | null {
  const text = cleanSelectedText(rawText)
  const words = extractWords(text)
  if (words.length === 0 || words.length > 8 || text.length > 120) {
    return null
  }

  if (words.length === 1) {
    const entry = getDictionaryEntry(words[0])
    if (!entry) return null
    return {
      kind: 'word',
      text,
      normalized: normalizeToken(text),
      lemma: entry.lemma,
      phonetic: entry.phonetic,
      partOfSpeech: entry.partOfSpeech,
      zhMeaning: entry.zhMeaning,
      enDefinition: entry.enDefinition,
      resolved: true,
      context,
      components: [entry],
    }
  }

  const normalized = normalizePhrase(text)
  const phrase = findPhraseDefinition(article, normalized)
  const components = words
    .map((word) => getDictionaryEntry(word))
    .filter((entry): entry is DictionaryRecord => Boolean(entry))

  if (phrase) {
    return {
      kind: 'phrase',
      text,
      normalized,
      lemma: phrase.phrase,
      phonetic: '',
      partOfSpeech: 'phrase',
      zhMeaning: phrase.zhMeaning,
      enDefinition: phrase.enDefinition,
      resolved: true,
      context,
      components,
    }
  }

  return {
    kind: 'phrase',
    text,
    normalized,
    lemma: text,
    phonetic: '',
    partOfSpeech: 'phrase',
    zhMeaning: '暂无固定短语释义',
    enDefinition:
      'This phrase is not yet in the phrase dictionary. Read each component in context.',
    resolved: false,
    context,
    components,
  }
}

export function resolveLexemeSelection(
  article: Article,
  rawText: string,
  context: string,
  rect: DOMRect,
  paragraphId: string,
): SelectedLexeme | null {
  const resolution = resolveLexemeDefinition(
    article,
    rawText,
    context,
  )
  return resolution
    ? { ...resolution, rect, paragraphId }
    : null
}
