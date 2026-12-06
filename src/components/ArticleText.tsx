import type {
  Article,
  LexemeMark,
  SelectedLexeme,
} from '../types'
import { resolveLexemeSelection } from '../lib/lexeme'
import { buildHighlightSegments } from '../lib/text'

interface ArticleTextProps {
  article: Article
  marks: LexemeMark[]
  onMarkLexeme: (lexeme: SelectedLexeme) => void
  onOpenLexeme: (lexeme: SelectedLexeme) => void
}

export function ArticleText({
  article,
  marks,
  onMarkLexeme,
  onOpenLexeme,
}: ArticleTextProps) {
  const captureSelection = (
    paragraphId: string,
    englishText: string,
    paragraphElement: HTMLParagraphElement,
  ) => {
    window.requestAnimationFrame(() => {
      const selection = window.getSelection()
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        return
      }

      const range = selection.getRangeAt(0)
      const startParagraph =
        range.startContainer.nodeType === Node.TEXT_NODE
          ? range.startContainer.parentElement?.closest(
              'p[data-paragraph-id]',
            )
          : (range.startContainer as Element).closest(
              'p[data-paragraph-id]',
            )
      const endParagraph =
        range.endContainer.nodeType === Node.TEXT_NODE
          ? range.endContainer.parentElement?.closest(
              'p[data-paragraph-id]',
            )
          : (range.endContainer as Element).closest(
              'p[data-paragraph-id]',
            )

      if (
        startParagraph !== paragraphElement ||
        endParagraph !== paragraphElement ||
        startParagraph.getAttribute('data-paragraph-id') !== paragraphId
      ) {
        return
      }

      const resolved = resolveLexemeSelection(
        article,
        selection.toString(),
        englishText,
        range.getBoundingClientRect(),
        paragraphId,
      )
      if (!resolved) return

      selection.removeAllRanges()
      onMarkLexeme(resolved)
    })
  }

  return (
    <div className="article-text">
      {article.paragraphs.map((paragraph, index) => (
        <div className="paragraph-pair" key={paragraph.id}>
          <div className="source-paragraph">
            <span className="paragraph-number" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <p
              data-paragraph-id={paragraph.id}
              tabIndex={0}
              onPointerUp={(event) =>
                captureSelection(
                  paragraph.id,
                  paragraph.en,
                  event.currentTarget,
                )
              }
              onKeyUp={(event) => {
                if (event.shiftKey) {
                  captureSelection(
                    paragraph.id,
                    paragraph.en,
                    event.currentTarget,
                  )
                }
              }}
            >
              {buildHighlightSegments(paragraph.en, marks).map((segment) =>
                segment.mark ? (
                  <mark
                    className={`lexeme-mark lexeme-mark--${segment.mark.kind}`}
                    data-kind={segment.mark.kind}
                    data-lexeme-key={`${segment.mark.kind}:${segment.mark.normalized}`}
                    key={`${paragraph.id}-${segment.start}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`查看已标记词 ${segment.mark.text} 的释义`}
                    title={`已标记：${segment.mark.text}，点击查看释义`}
                    onClick={(event) => {
                      const resolved = resolveLexemeSelection(
                        article,
                        segment.mark!.text,
                        paragraph.en,
                        event.currentTarget.getBoundingClientRect(),
                        paragraph.id,
                      )
                      if (resolved) onOpenLexeme(resolved)
                    }}
                    onKeyDown={(event) => {
                      if (
                        event.key !== 'Enter' &&
                        event.key !== ' '
                      ) {
                        return
                      }
                      event.preventDefault()
                      const resolved = resolveLexemeSelection(
                        article,
                        segment.mark!.text,
                        paragraph.en,
                        event.currentTarget.getBoundingClientRect(),
                        paragraph.id,
                      )
                      if (resolved) onOpenLexeme(resolved)
                    }}
                  >
                    {segment.text}
                  </mark>
                ) : (
                  <span key={`${paragraph.id}-${segment.start}`}>
                    {segment.text}
                  </span>
                ),
              )}
            </p>
          </div>

          <div className="translation-paragraph" lang="zh-CN">
            <span className="translation-mark" aria-hidden="true" />
            <p>{paragraph.zh}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
