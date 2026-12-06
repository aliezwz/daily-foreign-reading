import dictionaryData from '../data/dictionary.json'
import type { DictionaryRecord } from '../types'
import { normalizeToken } from './text'

const dictionary = dictionaryData as Record<string, DictionaryRecord>

export function getDictionaryEntry(
  token: string,
): DictionaryRecord | undefined {
  return dictionary[normalizeToken(token)]
}

export function hasDictionaryEntry(token: string): boolean {
  return Boolean(getDictionaryEntry(token))
}
