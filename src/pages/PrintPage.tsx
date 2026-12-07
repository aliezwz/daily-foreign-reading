import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ArrowLeft, Download, Printer } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { findArticle } from '../content'
import { downloadPrintPdf } from '../lib/export-print-pdf'
import { deriveVocabulary } from '../lib/vocabulary'
import { useLearningStore } from '../store/useLearningStore'
import { NotFoundPage } from '../components/NotFoundPage'

export function PrintPage() {
  const { date = '', articleId = '' } = useParams()
  const result = findArticle(date, articleId)
  const marksByArticle = useLearningStore(
    (state) => state.marksByArticle,
  )
  const vocabulary = useMemo(
    () => deriveVocabulary(marksByArticle),
    [marksByArticle],
  )
  const [includePaperTint, setIncludePaperTint] = useState(true)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const sheetRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!result) return
    const previousTitle = document.title
    document.title = `${result.article.titleZh}｜学习稿`
    return () => {
      document.title = previousTitle
    }
  }, [result])

  if (!result) return <NotFoundPage />

  const { article, edition } = result
  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return
    setIsExporting(true)
    setExportError('')
    try {
      await downloadPrintPdf(
        sheetRef.current,
        `${article.titleZh}｜学习稿`,
        includePaperTint,
      )
    } catch {
      setExportError('PDF 生成失败，请重试或使用系统打印。')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="print-page">
      <div className="print-toolbar">
        <Link
          to="/"
          className="print-toolbar__back"
        >
          <ArrowLeft size={17} />
          返回阅读页
        </Link>
        <span>下载 PDF 会自动使用文章标题作为文件名</span>
        <label className="print-toolbar__background">
          <input
            type="checkbox"
            checked={includePaperTint}
            onChange={(event) =>
              setIncludePaperTint(event.target.checked)
            }
          />
          包含纸张底色
        </label>
        <button
          className="print-toolbar__download"
          type="button"
          onClick={handleDownloadPdf}
          disabled={isExporting}
        >
          <Download size={17} />
          {isExporting ? '正在生成…' : '下载 PDF'}
        </button>
        <button
          className="print-toolbar__system-print"
          type="button"
          onClick={() => window.print()}
        >
          <Printer size={17} />
          系统打印
        </button>
      </div>

      {includePaperTint && (
        <img
          className="print-paper-tint"
          src="/images/print-paper.svg"
          alt=""
          aria-hidden="true"
        />
      )}

      <main
        className={`print-sheet${
          includePaperTint ? '' : ' print-sheet--plain'
        }`}
        ref={sheetRef}
      >
        <header className="print-cover">
          <div className="print-cover__top">
            <span>晨读外刊 · 精读学习稿</span>
            <span>{edition.date.replaceAll('-', ' / ')}</span>
          </div>
          <h1>{article.titleEn}</h1>
          <h2>{article.titleZh}</h2>
          <p>{article.dekZh}</p>
          <div className="print-cover__meta">
            <span>{article.source}</span>
            <span>{article.topicLabel}</span>
            <span>{article.wordCount} words</span>
          </div>
        </header>

        <div className="print-article">
          {article.paragraphs.map((paragraph, index) => (
            <section className="print-paragraph" key={paragraph.id}>
              <span className="print-paragraph__number">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="print-paragraph__english">
                {paragraph.en}
              </div>
              <div
                className="print-paragraph__chinese"
                lang="zh-CN"
              >
                {paragraph.zh}
              </div>
            </section>
          ))}
        </div>

        <section className="print-vocabulary">
          <div className="print-vocabulary__title">
            <div>
              <span>Vocabulary review</span>
              <h2>生词记录</h2>
            </div>
            <strong>{vocabulary.length} 个</strong>
          </div>

          {vocabulary.length === 0 ? (
            <p className="print-empty">这篇文章还没有标记生词。</p>
          ) : (
            <>
              <table>
                <thead>
                  <tr>
                    <th>单词</th>
                    <th>音标 / 词性</th>
                    <th>中文释义</th>
                    <th>来源日期</th>
                  </tr>
                </thead>
                <tbody>
                  {vocabulary.map((item) => (
                    <tr key={`${item.kind}:${item.normalized}`}>
                      <td>
                        <strong>{item.text}</strong>
                      </td>
                      <td>
                        {item.kind === 'phrase'
                          ? '固定词组'
                          : item.phonetic || '—'}
                        <small>{item.partOfSpeech}</small>
                      </td>
                      <td>{item.zhMeaning}</td>
                      <td>
                        {[
                          ...new Set(
                            item.sources.map(
                              (source) => source.editionDate,
                            ),
                          ),
                        ].join(', ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="print-context">
                <h3>语境摘录</h3>
                {vocabulary.map((item) => (
                  <div
                    className="print-context__item"
                    key={`${item.kind}:${item.normalized}`}
                  >
                    <strong>{item.text}</strong>
                    <p>{item.sources[0]?.context}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          <footer className="print-footer">
            <span>{article.sourceUrl}</span>
            <span>个人学习使用</span>
          </footer>
        </section>
      </main>

      {exportError && (
        <p className="print-export-error" role="status">
          {exportError}
        </p>
      )}
    </div>
  )
}
