import { z } from 'zod'

const paragraphSchema = z.object({
  id: z.string().min(1),
  en: z.string().min(1),
  zh: z.string().min(1),
})

const phraseSchema = z.object({
  phrase: z.string().min(1),
  aliases: z.array(z.string().min(1)).optional(),
  zhMeaning: z.string().min(1),
  enDefinition: z.string().min(1),
  example: z.string().min(1).optional(),
})

const articleSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  authors: z.array(z.string().min(1)).min(1),
  sourceUrl: z.string().url(),
  publishedAt: z.string().date(),
  titleEn: z.string().min(1),
  titleZh: z.string().min(1),
  dekEn: z.string().min(1),
  dekZh: z.string().min(1),
  topic: z.enum(['finance', 'technology', 'culture', 'history', 'society']),
  topicLabel: z.string().min(1),
  difficulty: z.string().min(1),
  wordCount: z.number().int().min(300),
  readingMinutes: z.number().int().min(5),
  image: z.string().min(1),
  imageAlt: z.string().min(1),
  imageCredit: z.string().min(1),
  paragraphs: z.array(paragraphSchema).min(5),
  phrases: z.array(phraseSchema),
})

const editionSchema = z.object({
  date: z.string().date(),
  issueLabel: z.string().min(1),
  curatorNote: z.string().min(1),
  articles: z.array(articleSchema).min(1).max(3),
})

export const editionsSchema = z.array(editionSchema).min(1)
