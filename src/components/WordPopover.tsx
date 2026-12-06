import {
  BookOpen,
  BookmarkMinus,
  BookmarkPlus,
  Volume2,
  X,
} from 'lucide-react'
import type { CSSProperties } from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLearningStore } from '../store/useLearningStore'
import type { SelectedLexeme } from '../types'

interface WordPopoverProps {
  articleId: string
  selectedLexeme: SelectedLexeme
  onClose: () => void
}

export function WordPopover({
  articleId,
  selectedLexeme,
  onClose,
}: WordPopoverProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{
    left: number
    top: number
    arrowLeft: number
    placement: 'above' | 'below'
  } | null>(null)
  const marksByArticle = useLearningStore(
    (state) => state.marksByArticle,
  )
  const toggleLexeme = useLearningStore((state) => state.toggleLexeme)
  const marked = (marksByArticle[articleId] ?? []).some(
    (mark) =>
      mark.kind === selectedLexeme.kind &&
      mark.normalized === selectedLexeme.normalized,
  )

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const paragraph = document.querySelector(
      `p[data-paragraph-id="${selectedLexeme.paragraphId}"]`,
    )
    const lexemeKey = `${selectedLexeme.kind}:${selectedLexeme.normalized}`
    const anchor = Array.from(
      paragraph?.querySelectorAll<HTMLElement>(
        'mark[data-lexeme-key]',
      ) ?? [],
    ).find(
      (element) => element.dataset.lexemeKey === lexemeKey,
    )
    let frame = 0

    const updatePosition = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        const anchorRect =
          anchor?.getBoundingClientRect() ?? selectedLexeme.rect
        if (
          anchor &&
          (anchorRect.bottom < 0 ||
            anchorRect.top > window.innerHeight)
        ) {
          onClose()
          return
        }

        const margin = 16
        const gap = 12
        const width = dialog.offsetWidth
        const height = dialog.offsetHeight
        const selectedCenter =
          anchorRect.left + anchorRect.width / 2
        const left = Math.min(
          Math.max(margin, selectedCenter - width / 2),
          window.innerWidth - width - margin,
        )
        let top = anchorRect.bottom + gap
        let placement: 'above' | 'below' = 'below'

        if (top + height > window.innerHeight - margin) {
          top = anchorRect.top - height - gap
          placement = 'above'
        }
        top = Math.min(
          Math.max(margin, top),
          Math.max(margin, window.innerHeight - height - margin),
        )

        setPosition({
          left,
          top,
          placement,
          arrowLeft: Math.min(
            width - 30,
            Math.max(20, selectedCenter - left - 6),
          ),
        })
      })
    }

    updatePosition()
    window.addEventListener('scroll', updatePosition, {
      passive: true,
    })
    window.addEventListener('resize', updatePosition)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', updatePosition)
      window.removeEventListener('resize', updatePosition)
    }
  }, [onClose, selectedLexeme])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!dialogRef.current?.contains(event.target as Node)) {
        onClose()
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  const label = selectedLexeme.resolved
    ? selectedLexeme.kind === 'phrase'
      ? '词组释义'
      : '本文词义'
    : '未收录搭配'

  const dialog = (
    <div
      ref={dialogRef}
      className={`word-popover word-popover--${
        position?.placement ?? 'below'
      }`}
      role="dialog"
      aria-modal="false"
      aria-label={`${selectedLexeme.text} 的释义`}
      style={
        {
          left: position?.left ?? 0,
          top: position?.top ?? 0,
          visibility: position ? 'visible' : 'hidden',
          '--popover-arrow-left': `${position?.arrowLeft ?? 52}px`,
        } as CSSProperties
      }
    >
      <div className="word-popover__topline">
        <div>
          <span className="word-popover__source">{label}</span>
          <h2>{selectedLexeme.lemma}</h2>
        </div>
        <button
          className="icon-button"
          type="button"
          onClick={onClose}
          aria-label="关闭释义"
        >
          <X size={18} />
        </button>
      </div>

      <div className="word-popover__pronunciation">
        {selectedLexeme.kind === 'phrase' ? (
          <BookOpen size={16} strokeWidth={1.8} />
        ) : (
          <Volume2 size={16} strokeWidth={1.8} />
        )}
        <span>
          {selectedLexeme.kind === 'phrase'
            ? `${selectedLexeme.components.length} 个组成词`
            : selectedLexeme.phonetic || '音标待补充'}
        </span>
        <span className="word-popover__pos">
          {selectedLexeme.partOfSpeech}
        </span>
      </div>

      <p
        className={`word-popover__meaning${
          selectedLexeme.resolved ? '' : ' is-unresolved'
        }`}
      >
        {selectedLexeme.zhMeaning}
      </p>
      <p className="word-popover__definition">
        {selectedLexeme.enDefinition}
      </p>

      {!selectedLexeme.resolved &&
        selectedLexeme.components.length > 0 && (
          <div className="word-popover__components">
            <span>逐词理解</span>
            {selectedLexeme.components.map((entry, index) => (
              <div
                className="word-popover__component"
                key={`${entry.token}-${index}`}
              >
                <strong>{entry.token}</strong>
                <p>{entry.zhMeaning}</p>
              </div>
            ))}
          </div>
        )}

      <button
        className={`mark-button${marked ? ' is-marked' : ''}`}
        type="button"
        onClick={() => {
          toggleLexeme(articleId, {
            kind: selectedLexeme.kind,
            text: selectedLexeme.text,
            normalized: selectedLexeme.normalized,
            lemma: selectedLexeme.lemma,
            context: selectedLexeme.context,
            markedAt: new Date().toISOString(),
          })
          if (marked) onClose()
        }}
      >
        {marked ? (
          <BookmarkMinus size={17} />
        ) : (
          <BookmarkPlus size={17} />
        )}
        {marked ? '移出生词页' : '标记为生词'}
      </button>
    </div>
  )

  return createPortal(dialog, document.body)
}
