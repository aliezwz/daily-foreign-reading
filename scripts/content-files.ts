import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { editionsSchema } from '../src/content/schema'
import type { ArticleEdition } from '../src/types'

export const projectRoot = resolve(import.meta.dirname, '..')
export const editionsDir = resolve(
  projectRoot,
  'src/content/editions',
)
export const editionOverridesDir = resolve(
  projectRoot,
  'src/content/editions-overrides',
)

async function readEditionFilesFrom(
  directory: string,
): Promise<
  Array<{ fileName: string; editions: ArticleEdition[] }>
> {
  let fileNames: string[]
  try {
    fileNames = await readdir(directory)
  } catch {
    return []
  }

  const jsonFileNames = fileNames
    .filter((fileName) => fileName.endsWith('.json'))
    .sort()

  return Promise.all(
    jsonFileNames.map(async (fileName) => {
      const raw = await readFile(
        resolve(directory, fileName),
        'utf8',
      )
      return {
        fileName,
        editions: editionsSchema.parse(JSON.parse(raw)),
      }
    }),
  )
}

export async function readEditionFiles(): Promise<
  Array<{ fileName: string; editions: ArticleEdition[] }>
> {
  return readEditionFilesFrom(editionsDir)
}

export async function readAllEditions(): Promise<ArticleEdition[]> {
  const [baseFiles, overrideFiles] = await Promise.all([
    readEditionFilesFrom(editionsDir),
    readEditionFilesFrom(editionOverridesDir),
  ])
  const editionsByDate = new Map<string, ArticleEdition>()

  for (const edition of baseFiles.flatMap((file) => file.editions)) {
    editionsByDate.set(edition.date, edition)
  }
  for (const edition of overrideFiles.flatMap(
    (file) => file.editions,
  )) {
    editionsByDate.set(edition.date, edition)
  }

  return [...editionsByDate.values()].sort((left, right) =>
    left.date.localeCompare(right.date),
  )
}

export function formatLocalDate(date = new Date()): string {
  const timeZone = process.env.READER_TIME_ZONE || 'Asia/Shanghai'
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  )

  return `${values.year}-${values.month}-${values.day}`
}
