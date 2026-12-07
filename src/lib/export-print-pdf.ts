function safePdfFilename(title: string): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/[.\s]+$/g, '')
    .trim()

  return `${cleaned || '晨读外刊学习稿'}.pdf`
}

export async function downloadPrintPdf(
  element: HTMLElement,
  title: string,
  includePaperTint: boolean,
): Promise<void> {
  const { default: html2pdf } = await import('html2pdf.js')
  const backgroundColor = includePaperTint
    ? '#fdfaf3'
    : '#ffffff'
  const originalMinHeight = element.style.minHeight
  const pageWidth = element.getBoundingClientRect().width
  const pageHeight = pageWidth * (297 / 210)
  const pageCount = Math.ceil(
    Math.max(element.scrollHeight, pageHeight) / pageHeight,
  )
  const remainder = Math.max(
    0,
    Math.ceil(pageCount * pageHeight - element.scrollHeight),
  )
  const spacer = document.createElement('div')
  spacer.setAttribute('aria-hidden', 'true')
  spacer.style.height = `${remainder}px`
  spacer.style.background = backgroundColor

  // 将纸张背景补足到完整页高，避免最后一页出现白色尾部。
  element.style.minHeight = `${Math.ceil(pageCount * pageHeight)}px`
  element.append(spacer)

  try {
    const sourceBytes = await html2pdf()
      .set({
        margin: 0,
        filename: safePdfFilename(title),
        image: {
          type: 'jpeg',
          quality: 0.96,
        },
        enableLinks: true,
        html2canvas: {
          backgroundColor,
          logging: false,
          scale: 2,
          useCORS: true,
          windowWidth: document.documentElement.clientWidth,
        },
        jsPDF: {
          unit: 'mm',
          format: 'a4',
          orientation: 'portrait',
        },
      })
      .from(element)
      .outputPdf('arraybuffer')
    let outputBytes = new Uint8Array(sourceBytes)

    if (includePaperTint) {
      const { PDFDocument, rgb } = await import('pdf-lib')
      const sourcePdf = await PDFDocument.load(sourceBytes)
      const outputPdf = await PDFDocument.create()
      outputPdf.setTitle(title)

      for (const sourcePage of sourcePdf.getPages()) {
        const { width, height } = sourcePage.getSize()
        const targetPage = outputPdf.addPage([width, height])
        targetPage.drawRectangle({
          x: 0,
          y: 0,
          width,
          height,
          color: rgb(253 / 255, 250 / 255, 243 / 255),
        })
        const embeddedPage = await outputPdf.embedPage(sourcePage)
        targetPage.drawPage(embeddedPage, {
          x: 0,
          y: 0,
          width,
          height,
        })
      }

      outputBytes = await outputPdf.save()
    }

    const blob = new Blob([outputBytes], {
      type: 'application/pdf',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = safePdfFilename(title)
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
  } finally {
    spacer.remove()
    element.style.minHeight = originalMinHeight
  }
}
