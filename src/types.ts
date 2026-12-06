export type Topic = 'finance' | 'technology' | 'culture' | 'history' | 'society'
export type LexemeKind = 'word' | 'phrase'

export interface ArticleParagraph {
  id: string
  en: string
  zh: string
}

export interface PhraseDefinition {
  phrase: string
  aliases?: string[]
  zhMeaning: string
  enDefinition: string
  example?: string
}

export interface Article {
  id: string
  source: string
  authors: string[]
  sourceUrl: string
  publishedAt: string
  titleEn: string
  titleZh: string
  dekEn: string
  dekZh: string
  topic: Topic
  topicLabel: string
  difficulty: string
  wordCount: number
  readingMinutes: number
  image: string
  imageAlt: string
  imageCredit: string
  paragraphs: ArticleParagraph[]
  phrases: PhraseDefinition[]
}

export interface ArticleEdition {
  date: string
  issueLabel: string
  curatorNote: string
  articles: Article[]
}

export interface DictionaryRecord {
  token: string
  lemma: string
  phonetic: string
  partOfSpeech: string
  zhMeaning: string
  enDefinition: string
  example: string
}

export interface LexemeMark {
  kind: LexemeKind
  text: string
  normalized: string
  lemma: string
  context: string
  markedAt: string
}

export interface VocabularySource {
  articleId: string
  kind: LexemeKind
  text: string
  normalized: string
  articleTitle: string
  articleTitleZh: string
  source: string
  editionDate: string
  context: string
  markedAt: string
}

export interface SelectedLexeme {
  kind: LexemeKind
  text: string
  normalized: string
  lemma: string
  phonetic: string
  partOfSpeech: string
  zhMeaning: string
  enDefinition: string
  resolved: boolean
  context: string
  paragraphId: string
  rect: {
    left: number
    top: number
    right: number
    bottom: number
    width: number
    height: number
  }
  components: DictionaryRecord[]
}

export interface VocabularyItem {
  kind: LexemeKind
  text: string
  normalized: string
  lemma: string
  phonetic: string
  partOfSpeech: string
  zhMeaning: string
  enDefinition: string
  resolved: boolean
  components: DictionaryRecord[]
  firstMarkedAt: string
  sources: VocabularySource[]
}
