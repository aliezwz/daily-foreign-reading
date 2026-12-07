import type { CSSProperties } from 'react'
import { useEffect, useMemo, useState } from 'react'
import {
  ALargeSmall,
  ArrowRight,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  FileDown,
  Languages,
  Minus,
  NotebookPen,
  Plus,
  Printer,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { ArticleText } from '../components/ArticleText'
import { SiteHeader } from '../components/SiteHeader'
import { WordPopover } from '../components/WordPopover'
import { resolveEdition } from '../content'
import {
  articleImageUrl,
  fallbackImageForTopic,
} from '../lib/article-image'
import { downloadMarkdown } from '../lib/export-markdown'
import { deriveVocabulary } from '../lib/vocabulary'
import { useLearningStore } from '../store/useLearningStore'
import type { SelectedLexeme } from '../types'

function formatChineseDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return `${year}年${month}月${day}日`
}

export function ReaderPage() {
  const [currentTime, setCurrentTime] = useState(() => new Date())
  const { edition, isLatestFallback } = useMemo(
    () => resolveEdition(currentTime),
    [currentTime],
  )
  const activeArticleByDate = useLearningStore(
    (state) => state.activeArticleByDate,
  )
  const marksByArticle = useLearningStore(
    (state) => state.marksByArticle,
  )
  const showTranslation = useLearningStore(
    (state) => state.showTranslation,
  )
  const mobileView = useLearningStore((state) => state.mobileView)
  const fontScale = useLearningStore((state) => state.fontScale)
  const setActiveArticle = useLearningStore(
    (state) => state.setActiveArticle,
  )
  const setShowTranslation = useLearningStore(
    (state) => state.setShowTranslation,
  )
  const setMobileView = useLearningStore((state) => state.setMobileView)
  const increaseFontScale = useLearningStore(
    (state) => state.increaseFontScale,
  )
  const decreaseFontScale = useLearningStore(
    (state) => state.decreaseFontScale,
  )
  const toggleLexeme = useLearningStore(
    (state) => state.toggleLexeme,
  )
  const [selectedLexeme, setSelectedLexeme] =
    useState<SelectedLexeme | null>(null)
  const [exportNotice, setExportNotice] = useState('')
  const [failedImageArticleId, setFailedImageArticleId] =
    useState('')

  useEffect(() => {
    let timer = 0
    const scheduleNextDay = () => {
      const now = new Date()
      const nextDay = new Date(now)
      nextDay.setHours(24, 0, 1, 0)
      timer = window.setTimeout(() => {
        setCurrentTime(new Date())
        scheduleNextDay()
      }, nextDay.getTime() - now.getTime())
    }

    scheduleNextDay()
    return () => window.clearTimeout(timer)
  }, [])

  const storedArticleId = activeArticleByDate[edition.date]
  const activeArticle =
    edition.articles.find((article) => article.id === storedArticleId) ??
    edition.articles[0]
  const marks = marksByArticle[activeArticle.id] ?? []
  const imageSource =
    failedImageArticleId === activeArticle.id
      ? fallbackImageForTopic(activeArticle.topic)
      : articleImageUrl(activeArticle.image)
  const vocabulary = useMemo(
    () => deriveVocabulary(marksByArticle),
    [marksByArticle],
  )

  useEffect(() => {
    if (storedArticleId !== activeArticle.id) {
      setActiveArticle(edition.date, activeArticle.id)
    }
  }, [
    activeArticle.id,
    edition.date,
    setActiveArticle,
    storedArticleId,
  ])

  useEffect(() => {
    setSelectedLexeme(null)
  }, [activeArticle.id])

  useEffect(() => {
    if (!exportNotice) return
    const timer = window.setTimeout(() => setExportNotice(''), 2400)
    return () => window.clearTimeout(timer)
  }, [exportNotice])

  const handleMarkdown = () => {
    downloadMarkdown(activeArticle, edition.date, vocabulary)
    setExportNotice('Markdown 学习稿已生成')
  }

  const handleMarkLexeme = (lexeme: SelectedLexeme) => {
    const isMarked = marks.some(
      (mark) =>
        mark.kind === lexeme.kind &&
        mark.normalized === lexeme.normalized,
    )
    if (!isMarked) {
      toggleLexeme(activeArticle.id, {
        kind: lexeme.kind,
        text: lexeme.text,
        normalized: lexeme.normalized,
        lemma: lexeme.lemma,
        context: lexeme.context,
        markedAt: new Date().toISOString(),
      })
    }
    setSelectedLexeme(lexeme)
  }

  const handleOpenLexeme = (lexeme: SelectedLexeme) => {
    setSelectedLexeme(lexeme)
  }

  return (
    <div className="site-page">
      <SiteHeader />

      <main className="reader-shell">
        <section className="edition-strip" aria-label="本期文章">
          <div className="edition-strip__intro">
            <span className="edition-strip__date">
              {formatChineseDate(edition.date)}
            </span>
            <span className="edition-strip__issue">
              {edition.issueLabel}
            </span>
            <p>{edition.curatorNote}</p>
          </div>

          <div className="article-tabs" role="tablist">
            {edition.articles.map((article, index) => {
              const isActive = article.id === activeArticle.id
              const articleMarkCount = (
                marksByArticle[article.id] ?? []
              ).length
              return (
                <button
                  className={`article-tab${isActive ? ' is-active' : ''}`}
                  key={article.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() =>
                    setActiveArticle(edition.date, article.id)
                  }
                >
                  <span className="article-tab__index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="article-tab__copy">
                    <span>{article.topicLabel}</span>
                    <em className="article-tab__title-en">
                      {article.titleEn}
                    </em>
                    <strong>{article.titleZh}</strong>
                  </span>
                  {articleMarkCount > 0 && (
                    <span
                      className="article-tab__marks"
                      title={`${articleMarkCount} 个生词`}
                    >
                      {articleMarkCount}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {isLatestFallback && (
          <div className="notice-bar">
            今天还没有新一期，正在显示最近一期内容。
          </div>
        )}

        <article className="article-spread">
          <header className="article-hero">
            <div className="article-hero__copy">
              <div className="article-hero__source">
                <span>{activeArticle.source}</span>
                <span>{activeArticle.topicLabel}</span>
                <a
                  href={activeArticle.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  原文
                  <ArrowUpRight size={13} />
                </a>
              </div>

              <h1>{activeArticle.titleEn}</h1>
              <h2>{activeArticle.titleZh}</h2>
              <p className="article-hero__dek">
                {activeArticle.dekZh}
              </p>

              <div className="article-meta">
                <span>{activeArticle.wordCount} 词</span>
                <span>约 {activeArticle.readingMinutes} 分钟</span>
                <span>来源：{activeArticle.source}</span>
              </div>
            </div>

            <figure className="article-hero__visual">
              <img
                key={activeArticle.id}
                src={imageSource}
                alt={activeArticle.imageAlt}
                onError={() =>
                  setFailedImageArticleId(activeArticle.id)
                }
              />
            </figure>
          </header>

          <div className="reading-toolbar">
            <div className="reading-hint">
              <span className="reading-hint__dot" />
              拖动选中后立即查词；点击已高亮文字也可再次查看
            </div>

            <div className="reading-actions">
              <div className="font-controls" aria-label="正文字号">
                <ALargeSmall size={17} strokeWidth={1.7} />
                <button
                  type="button"
                  onClick={decreaseFontScale}
                  aria-label="缩小正文字号"
                  disabled={fontScale <= 0.9}
                >
                  <Minus size={14} />
                </button>
                <button
                  type="button"
                  onClick={increaseFontScale}
                  aria-label="放大正文字号"
                  disabled={fontScale >= 1.16}
                >
                  <Plus size={14} />
                </button>
              </div>

              <button
                className="toolbar-button translation-toggle"
                type="button"
                onClick={() =>
                  setShowTranslation(!showTranslation)
                }
              >
                {showTranslation ? (
                  <EyeOff size={16} />
                ) : (
                  <Eye size={16} />
                )}
                {showTranslation ? '隐藏译文' : '显示译文'}
              </button>

              <div className="mobile-view-switch" aria-label="显示内容">
                <button
                  type="button"
                  className={
                    mobileView === 'original' ? 'is-active' : ''
                  }
                  onClick={() => setMobileView('original')}
                >
                  原文
                </button>
                <button
                  type="button"
                  className={
                    mobileView === 'translation' ? 'is-active' : ''
                  }
                  onClick={() => setMobileView('translation')}
                >
                  译文
                </button>
              </div>
            </div>
          </div>

          <div
            className={`reading-spread${
              showTranslation ? '' : ' translation-hidden'
            }${mobileView === 'translation' ? ' mobile-show-translation' : ''}`}
            style={
              {
                '--reader-scale': fontScale,
              } as CSSProperties
            }
          >
            <div className="column-headings" aria-hidden="true">
              <span>
                <Languages size={15} />
                Original
              </span>
              <span>译文</span>
            </div>
            <ArticleText
              article={activeArticle}
              marks={marks}
              onMarkLexeme={handleMarkLexeme}
              onOpenLexeme={handleOpenLexeme}
            />
          </div>

          <footer className="article-finish">
            <div className="article-finish__summary">
              <span className="article-finish__icon">
                <Check size={18} />
              </span>
              <div>
                <strong>
                  {marks.length === 0
                    ? '这一篇还没有标记生词'
                    : `这一篇已留下 ${marks.length} 个生词`}
                </strong>
                <p>
                  生词会跨文章保存，读完后可以统一复习或导出。
                </p>
              </div>
            </div>

            <div className="article-finish__actions">
              <Link className="text-link" to="/wordbook">
                <NotebookPen size={17} />
                查看生词页
                <ArrowRight size={15} />
              </Link>
              <button
                className="toolbar-button"
                type="button"
                onClick={handleMarkdown}
              >
                <FileDown size={16} />
                导出 Markdown
              </button>
              <Link
                className="toolbar-button toolbar-button--dark"
                to={`/print/${edition.date}/${activeArticle.id}`}
              >
                <Printer size={16} />
                导出 PDF
              </Link>
            </div>
          </footer>
        </article>
      </main>

      {selectedLexeme && (
        <WordPopover
          articleId={activeArticle.id}
          selectedLexeme={selectedLexeme}
          onClose={() => setSelectedLexeme(null)}
        />
      )}

      <div className="sr-only" aria-live="polite">
        {exportNotice}
      </div>
    </div>
  )
}
