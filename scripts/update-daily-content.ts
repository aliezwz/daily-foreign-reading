import {
  generateDailyEdition,
  resolveGenerateOptions,
} from './daily/generate'

const options = resolveGenerateOptions(process.argv.slice(2))

try {
  const edition = await generateDailyEdition(options)
  console.log(
    `已生成 ${edition.date} 内容：${edition.articles.length} 篇文章，来源为 ${[
      ...new Set(edition.articles.map((article) => article.source)),
    ].join('、')}。`,
  )
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
