import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { searchWord } from 'ecdict'
import type {
  DictionaryRecord,
  PhraseDefinition,
} from '../src/types'
import {
  extractWords,
  getContextSentence,
  normalizePhrase,
} from '../src/lib/text'
import { projectRoot, readAllEditions } from './content-files'

type Override = Omit<DictionaryRecord, 'token' | 'example'> & {
  example: string
}

interface EcdictResult {
  lemma?: string
  phonetic?: string
  translation?: string
  definition?: string
  pos?: string
}

const overridesPath = resolve(
  projectRoot,
  'src/data/dictionary-overrides.json',
)
const outputPath = resolve(
  projectRoot,
  'src/data/dictionary.json',
)
const phraseOutputPath = resolve(
  projectRoot,
  'src/data/phrase-dictionary.json',
)

const editions = await readAllEditions()
const overrides = JSON.parse(
  await readFile(overridesPath, 'utf8'),
) as Record<string, Override>

const contexts = new Map<string, string>()
const phrases: Record<string, PhraseDefinition> = {}

for (const edition of editions) {
  for (const article of edition.articles) {
    for (const paragraph of article.paragraphs) {
      for (const token of extractWords(paragraph.en)) {
        if (!contexts.has(token)) {
          contexts.set(
            token,
            getContextSentence(paragraph.en, token),
          )
        }
      }
    }

    // 词组汇入全局词典，后续文章可复用已经校对过的释义。
    for (const phrase of article.phrases) {
      const keys = [phrase.phrase, ...(phrase.aliases ?? [])].map(
        normalizePhrase,
      )
      for (const key of keys) {
        phrases[key] ??= phrase
      }
    }
  }
}

function cleanText(value: unknown): string {
  return typeof value === 'string'
    ? value.replaceAll('\\n', ' ').replace(/\s+/g, ' ').trim()
    : ''
}

function firstMeaning(value: unknown): string {
  return typeof value === 'string'
    ? value
        .replaceAll('\\n', '\n')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find(Boolean) ?? ''
    : ''
}

function cleanPos(value: unknown): string {
  const raw = cleanText(value)
  if (!raw) return 'word'
  return raw
    .split('/')[0]
    .replaceAll(':', '')
    .replaceAll(' ', '')
}

const dictionary: Record<string, DictionaryRecord> = {}

for (const token of [...contexts.keys()].sort()) {
  const override = overrides[token]
  if (override) {
    dictionary[token] = {
      token,
      lemma: override.lemma,
      phonetic: override.phonetic,
      partOfSpeech: override.partOfSpeech,
      zhMeaning: override.zhMeaning,
      enDefinition: override.enDefinition,
      example: override.example,
    }
    continue
  }

  const result = searchWord(token, {
    caseInsensitive: true,
  }) as EcdictResult | null

  dictionary[token] = {
    token,
    lemma: cleanText(result?.lemma) || token,
    phonetic: cleanText(result?.phonetic),
    partOfSpeech: cleanPos(result?.pos),
    zhMeaning:
      firstMeaning(result?.translation) ||
      '本文专有名词，请结合上下文理解。',
    enDefinition:
      firstMeaning(result?.definition) ||
      'A proper noun or specialized term used in this article.',
    example: contexts.get(token) ?? '',
  }
}

await writeFile(outputPath, `${JSON.stringify(dictionary, null, 2)}\n`)
await writeFile(
  phraseOutputPath,
  `${JSON.stringify(phrases, null, 2)}\n`,
)

const properNounCount = Object.values(dictionary).filter((entry) =>
  entry.zhMeaning.includes('专有名词'),
).length

console.log(
  `已生成 ${Object.keys(dictionary).length} 个单词词条和 ${Object.keys(phrases).length} 个词组词条，其中 ${properNounCount} 个单词需结合上下文理解。`,
)
