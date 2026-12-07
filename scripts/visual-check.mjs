import { mkdir, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const edgePath =
  process.env.EDGE_PATH ??
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const baseUrl = process.env.APP_URL ?? 'http://127.0.0.1:3002'
const outputDir = resolve(process.cwd(), 'tmp/screenshots')

await mkdir(outputDir, { recursive: true })

const browser = await chromium.launch({
  executablePath: edgePath,
  headless: true,
})

async function assertNoHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    viewport: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }))
  if (metrics.scrollWidth > metrics.viewport + 1) {
    throw new Error(
      `${label} 存在横向溢出：${metrics.scrollWidth}px > ${metrics.viewport}px`,
    )
  }
  return metrics
}

async function selectText(page, paragraphId, text) {
  const paragraph = page.locator(
    `p[data-paragraph-id="${paragraphId}"]`,
  )
  await paragraph.scrollIntoViewIfNeeded()
  await page.waitForTimeout(100)
  await page.evaluate(
    ({ paragraphId: id, selectedText }) => {
      const element = document.querySelector(
        `p[data-paragraph-id="${id}"]`,
      )
      if (!element) throw new Error(`未找到段落：${id}`)

      const fullText = element.textContent ?? ''
      const start = fullText.indexOf(selectedText)
      if (start < 0) {
        throw new Error(`段落中未找到选区：${selectedText}`)
      }

      const nodes = []
      const walker = document.createTreeWalker(
        element,
        NodeFilter.SHOW_TEXT,
      )
      let offset = 0
      let current = walker.nextNode()
      while (current) {
        const length = current.textContent?.length ?? 0
        nodes.push({
          node: current,
          start: offset,
          end: offset + length,
        })
        offset += length
        current = walker.nextNode()
      }

      const pointAt = (target) => {
        const found = nodes.find(
          (item) =>
            target >= item.start &&
            target <= item.end,
        )
        if (!found) throw new Error('无法定位选区文本节点')
        return {
          node: found.node,
          offset: Math.min(
            target - found.start,
            found.node.textContent?.length ?? 0,
          ),
        }
      }

      const startPoint = pointAt(start)
      const endPoint = pointAt(start + selectedText.length)
      const range = document.createRange()
      range.setStart(startPoint.node, startPoint.offset)
      range.setEnd(endPoint.node, endPoint.offset)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
      element.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          cancelable: true,
          pointerType: 'mouse',
        }),
      )
    },
    { paragraphId, selectedText: text },
  )
}

try {
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
    deviceScaleFactor: 1,
  })
  const desktopPage = await desktop.newPage()
  await desktopPage.goto(baseUrl, { waitUntil: 'networkidle' })
  const currentArticleTargets = await desktopPage.evaluate(() => {
    const paragraphs = [
      ...document.querySelectorAll('p[data-paragraph-id]'),
    ]
    const healthParagraph = paragraphs.find((paragraph) =>
      paragraph.textContent?.includes('health'),
    )
    const compoundParagraph = paragraphs.find((paragraph) =>
      paragraph.textContent?.includes('face-to-face'),
    )
    const printLink = document.querySelector(
      '.article-finish a[href^="/print/"]',
    )

    return {
      healthParagraphId:
        healthParagraph?.getAttribute('data-paragraph-id') ?? '',
      compoundParagraphId:
        compoundParagraph?.getAttribute('data-paragraph-id') ?? '',
      printHref: printLink?.getAttribute('href') ?? '',
    }
  })
  if (
    !currentArticleTargets.healthParagraphId ||
    !currentArticleTargets.compoundParagraphId ||
    !currentArticleTargets.printHref
  ) {
    throw new Error('无法从当前期次读取视觉检查所需文章信息')
  }
  const desktopMetrics = await assertNoHorizontalOverflow(
    desktopPage,
    '桌面阅读页',
  )
  await desktopPage.screenshot({
    path: resolve(outputDir, 'reader-desktop.png'),
  })
  await desktopPage.evaluate(() =>
    window.scrollTo({ top: 920, behavior: 'instant' }),
  )
  await desktopPage.waitForTimeout(150)
  await desktopPage.screenshot({
    path: resolve(outputDir, 'reader-desktop-reading.png'),
  })

  const downloadPromise = desktopPage.waitForEvent('download')
  await desktopPage
    .getByRole('button', { name: '导出 Markdown' })
    .click()
  const download = await downloadPromise
  if (!download.suggestedFilename().endsWith('.md')) {
    throw new Error(
      `Markdown 文件名不正确：${download.suggestedFilename()}`,
    )
  }

  await selectText(
    desktopPage,
    currentArticleTargets.healthParagraphId,
    'health',
  )
  await desktopPage
    .locator('mark[data-lexeme-key="word:health"]')
    .first()
    .waitFor()
  await desktopPage.locator('.word-popover').waitFor()
  if (await desktopPage.locator('.word-popover__example').count()) {
    throw new Error('释义卡中仍显示已删除的语境模块')
  }
  if (
    (await desktopPage
      .locator('mark[data-lexeme-key="word:health"]')
      .count()) < 2
  ) {
    throw new Error('同一单词的多个出现位置未同步高亮')
  }
  const marked = await desktopPage
    .locator('.word-popover .mark-button')
    .innerText()
  if (!marked.includes('移出生词页')) {
    throw new Error(`单词点击后未成功标记：${marked}`)
  }
  await desktopPage.waitForTimeout(250)
  await desktopPage.screenshot({
    path: resolve(outputDir, 'reader-word-popover.png'),
    animations: 'disabled',
  })
  const desktopAnchorBefore = await desktopPage
    .locator('.lexeme-mark')
    .first()
    .boundingBox()
  const desktopPopoverBefore = await desktopPage
    .locator('.word-popover')
    .boundingBox()
  const desktopGapBefore =
    desktopPopoverBefore.y -
    (desktopAnchorBefore.y + desktopAnchorBefore.height)
  await desktopPage.mouse.wheel(0, 80)
  await desktopPage.waitForTimeout(180)
  if ((await desktopPage.locator('.word-popover').count()) !== 1) {
    throw new Error('桌面滚动页面后查词卡片意外消失')
  }
  const desktopAnchorAfter = await desktopPage
    .locator('.lexeme-mark')
    .first()
    .boundingBox()
  const desktopPopoverAfter = await desktopPage
    .locator('.word-popover')
    .boundingBox()
  const desktopGapAfter =
    desktopPopoverAfter.y -
    (desktopAnchorAfter.y + desktopAnchorAfter.height)
  if (Math.abs(desktopGapAfter - desktopGapBefore) > 4) {
    throw new Error(
      `桌面查词卡片未跟随选区：${desktopGapBefore} → ${desktopGapAfter}`,
    )
  }
  await desktopPage
    .locator('.word-popover .icon-button')
    .click()
  await desktopPage
    .locator('mark[data-lexeme-key="word:health"]')
    .first()
    .click()
  await desktopPage.locator('.word-popover').waitFor()
  await desktopPage
    .locator('.word-popover .icon-button')
    .click()

  await selectText(
    desktopPage,
    currentArticleTargets.healthParagraphId,
    'mental health',
  )
  await desktopPage
    .locator('mark[data-lexeme-key="phrase:mental health"]')
    .first()
    .waitFor()
  await desktopPage.locator('.word-popover').waitFor()
  const phraseLabel = await desktopPage
    .locator('.word-popover__source')
    .innerText()
  const phraseMeaning = await desktopPage
    .locator('.word-popover__meaning')
    .innerText()
  if (phraseLabel !== '词组释义' || !phraseMeaning.includes('心理')) {
    throw new Error(
      `固定搭配解析失败：${phraseLabel} / ${phraseMeaning}`,
    )
  }
  await desktopPage.waitForTimeout(250)
  const phraseAnchorBox = await desktopPage
    .locator('.lexeme-mark--phrase')
    .first()
    .boundingBox()
  const phrasePopoverBox = await desktopPage
    .locator('.word-popover')
    .boundingBox()
  const phrasePopoverClass = await desktopPage
    .locator('.word-popover')
    .getAttribute('class')
  const placementGap =
    phrasePopoverClass?.includes('word-popover--above')
      ? phraseAnchorBox.y -
        (phrasePopoverBox.y + phrasePopoverBox.height)
      : phrasePopoverBox.y -
        (phraseAnchorBox.y + phraseAnchorBox.height)
  if (placementGap < 0 || placementGap > 20) {
    throw new Error(`查词卡片与选区距离异常：${placementGap}px`)
  }
  await desktopPage.screenshot({
    path: resolve(outputDir, 'reader-phrase-popover.png'),
    animations: 'disabled',
  })
  await desktopPage
    .locator('.word-popover .icon-button')
    .click()
  await selectText(
    desktopPage,
    currentArticleTargets.healthParagraphId,
    'International health',
  )
  await desktopPage
    .locator('mark[data-lexeme-key="phrase:international health"]')
    .waitFor()
  await desktopPage.locator('.word-popover').waitFor()
  const unknownPhraseLabel = await desktopPage
    .locator('.word-popover__source')
    .innerText()
  const componentCount = await desktopPage
    .locator('.word-popover__component')
    .count()
  if (unknownPhraseLabel !== '未收录搭配' || componentCount !== 2) {
    throw new Error(
      `未收录词组降级异常：${unknownPhraseLabel} / ${componentCount} 个组成词`,
    )
  }
  await desktopPage.waitForTimeout(250)
  await desktopPage.screenshot({
    path: resolve(outputDir, 'reader-unknown-phrase-popover.png'),
    animations: 'disabled',
  })
  await desktopPage
    .locator('.word-popover .icon-button')
    .click()
  await selectText(
    desktopPage,
    currentArticleTargets.compoundParagraphId,
    'face-to-face',
  )
  await desktopPage.locator('.word-popover').waitFor()
  const compoundLabel = await desktopPage
    .locator('.word-popover__source')
    .innerText()
  const compoundMeaning = await desktopPage
    .locator('.word-popover__meaning')
    .innerText()
  if (
    compoundLabel !== '本文词义' ||
    !compoundMeaning.includes('面对面')
  ) {
    throw new Error(
      `连字符复合词解析失败：${compoundLabel} / ${compoundMeaning}`,
    )
  }
  await desktopPage.screenshot({
    path: resolve(outputDir, 'reader-compound-word-popover.png'),
    animations: 'disabled',
  })

  await desktopPage.goto(`${baseUrl}/wordbook`, {
    waitUntil: 'networkidle',
  })
  const wordbookCount = await desktopPage
    .locator('.vocabulary-entry')
    .count()
  if (wordbookCount !== 4) {
    throw new Error(`生词页记录数量异常：${wordbookCount}`)
  }
  await desktopPage.screenshot({
    path: resolve(outputDir, 'wordbook-desktop.png'),
  })

  await desktopPage.goto(`${baseUrl}${currentArticleTargets.printHref}`, {
    waitUntil: 'networkidle',
  })
  await desktopPage.screenshot({
    path: resolve(outputDir, 'print-desktop.png'),
  })
  const pdfPath = resolve(outputDir, 'current-study-sheet.pdf')
  await desktopPage.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
  })
  const pdfStat = await stat(pdfPath)
  if (pdfStat.size < 20_000) {
    throw new Error(`PDF 文件异常，大小仅 ${pdfStat.size} 字节`)
  }
  await desktop.close()

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  })
  const mobilePage = await mobile.newPage()
  await mobilePage.goto(baseUrl, { waitUntil: 'networkidle' })
  const mobileMetrics = await assertNoHorizontalOverflow(
    mobilePage,
    '手机阅读页',
  )
  await mobilePage.screenshot({
    path: resolve(outputDir, 'reader-mobile.png'),
  })

  await mobilePage
    .getByRole('button', { name: '译文', exact: true })
    .click()
  await mobilePage
    .getByRole('button', { name: '原文', exact: true })
    .click()
  const mobileParagraphId = await mobilePage
    .locator('p[data-paragraph-id]')
    .first()
    .getAttribute('data-paragraph-id')
  if (!mobileParagraphId) {
    throw new Error('手机页面未找到正文段落')
  }
  await selectText(mobilePage, mobileParagraphId, 'health')
  await mobilePage
    .locator('mark[data-lexeme-key="word:health"]')
    .first()
    .waitFor()
  await mobilePage.locator('.word-popover').waitFor()
  const popoverStyle = await mobilePage
    .locator('.word-popover')
    .evaluate((element) => {
      const style = getComputedStyle(element)
      const rect = element.getBoundingClientRect()
      return {
        background: style.backgroundColor,
        opacity: style.opacity,
        top: Math.round(rect.top),
        height: Math.round(rect.height),
      }
    })
  const stacking = await mobilePage.evaluate(() => ({
    atPoint: document
      .elementsFromPoint(60, 430)
      .slice(0, 5)
      .map((element) => element.className?.toString() || element.tagName),
  }))
  await mobilePage.waitForTimeout(250)
  await mobilePage.screenshot({
    path: resolve(outputDir, 'reader-mobile-popover.png'),
    animations: 'disabled',
  })
  await mobilePage.locator('.word-popover').screenshot({
    path: resolve(outputDir, 'word-popover-mobile-only.png'),
  })
  await mobilePage.evaluate(() => window.scrollBy(0, 80))
  await mobilePage.waitForTimeout(180)
  if ((await mobilePage.locator('.word-popover').count()) !== 1) {
    throw new Error('手机滚动页面后查词抽屉意外消失')
  }
  await mobile.close()

  console.log(
    [
      '视觉与交互检查通过',
      `桌面视口：${desktopMetrics.viewport}px`,
      `手机视口：${mobileMetrics.viewport}px`,
      `生词页记录：${wordbookCount} 条`,
      `手机查词面板：${popoverStyle.background} / ${popoverStyle.height}px`,
      `覆盖层级：${stacking.atPoint.join(' > ')}`,
      `Markdown 导出：${download.suggestedFilename()}`,
      `PDF 导出：${Math.round(pdfStat.size / 1024)} KB`,
    ].join('\n'),
  )
} finally {
  await browser.close()
}
