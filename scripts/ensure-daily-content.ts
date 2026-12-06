import { access } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  editionsDir,
  formatLocalDate,
  readAllEditions,
} from './content-files'
import { generateDailyEdition } from './daily/generate'

const date = formatLocalDate()
const todayPath = resolve(editionsDir, `${date}.json`)

async function exists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

if (await exists(todayPath)) {
  console.log(`${date} 的内容已经存在，无需更新。`)
  process.exit(0)
}

try {
  const edition = await generateDailyEdition({
    date,
    force: false,
    articleLimit: 3,
    preview: false,
  })
  console.log(
    `已自动补齐 ${date} 内容：${edition.articles.length} 篇文章。`,
  )
} catch (error) {
  const editions = await readAllEditions()
  const hasFallback = editions.length > 0
  console.warn(
    `今日内容自动生成失败：${
      error instanceof Error ? error.message : String(error)
    }`,
  )
  if (!hasFallback) {
    process.exitCode = 1
  } else {
    console.warn('将继续使用最近一期内容，下次启动时会再次尝试。')
  }
}
