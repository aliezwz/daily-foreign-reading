import { useMemo, useState } from 'react'
import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { SiteHeader } from '../components/SiteHeader'
import { SyncPanel } from '../components/SyncPanel'
import { deriveVocabulary } from '../lib/vocabulary'
import { useLearningStore } from '../store/useLearningStore'

function formatShortDate(date: string): string {
  return date.replaceAll('-', '.')
}

export function WordbookPage() {
  const marksByArticle = useLearningStore(
    (state) => state.marksByArticle,
  )
  const removeLexeme = useLearningStore(
    (state) => state.removeLexeme,
  )
  const [query, setQuery] = useState('')
  const [dateFilter, setDateFilter] = useState('全部日期')
  const vocabulary = useMemo(
    () => deriveVocabulary(marksByArticle),
    [marksByArticle],
  )

  const allDates = [
    ...new Set(
      vocabulary.flatMap((item) =>
        item.sources.map((source) => source.editionDate),
      ),
    ),
  ].sort((a, b) => b.localeCompare(a))

  const filtered = vocabulary.filter((item) => {
    const normalizedQuery = query.trim().toLowerCase()
    const matchesQuery =
      !normalizedQuery ||
      item.text.toLowerCase().includes(normalizedQuery) ||
      item.lemma.toLowerCase().includes(normalizedQuery) ||
      item.zhMeaning.toLowerCase().includes(normalizedQuery) ||
      item.enDefinition.toLowerCase().includes(normalizedQuery) ||
      item.sources.some(
        (source) =>
          source.articleTitle
            .toLowerCase()
            .includes(normalizedQuery) ||
          source.articleTitleZh.includes(normalizedQuery),
      )
    const matchesDate =
      dateFilter === '全部日期' ||
      item.sources.some(
        (source) => source.editionDate === dateFilter,
      )
    return matchesQuery && matchesDate
  })

  return (
    <div className="site-page">
      <SiteHeader />

      <main className="wordbook-shell">
        <header className="wordbook-hero">
          <div>
            <span className="wordbook-hero__kicker">
              Vocabulary notebook
            </span>
            <h1>生词札记</h1>
            <p>
              生词从阅读中长出来。保留语境，比记住一个孤立的释义更重要。
            </p>
          </div>

          <div className="wordbook-total">
            <strong>{String(vocabulary.length).padStart(2, '0')}</strong>
            <span>个累积生词</span>
          </div>
        </header>

        <SyncPanel />

        {vocabulary.length === 0 ? (
          <section className="wordbook-empty">
            <span className="wordbook-empty__shape" aria-hidden="true">
              Aa
            </span>
            <div>
              <h2>生词页还是空的</h2>
              <p>
                回到今日阅读，点击不熟悉的单词，它们会带着原文语境出现在这里。
              </p>
              <Link className="primary-button" to="/">
                <BookOpenText size={17} />
                去读今天的文章
                <ArrowRight size={16} />
              </Link>
            </div>
          </section>
        ) : (
          <>
            <div className="wordbook-tools">
              <label className="search-field">
                <Search size={17} />
                <span className="sr-only">搜索生词</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索单词、释义或文章"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="清空搜索"
                  >
                    <X size={15} />
                  </button>
                )}
              </label>

              <label className="date-select">
                <CalendarDays size={16} />
                <span className="sr-only">按日期筛选</span>
                <select
                  value={dateFilter}
                  onChange={(event) =>
                    setDateFilter(event.target.value)
                  }
                >
                  <option>全部日期</option>
                  {allDates.map((date) => (
                    <option value={date} key={date}>
                      {formatShortDate(date)}
                    </option>
                  ))}
                </select>
              </label>

              <span className="wordbook-result-count">
                当前显示 {filtered.length} 个
              </span>
            </div>

            {filtered.length === 0 ? (
              <div className="filter-empty">
                <p>没有找到匹配的生词。</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setDateFilter('全部日期')
                  }}
                >
                  清除筛选
                </button>
              </div>
            ) : (
              <div className="vocabulary-list">
                {filtered.map((item, index) => (
                  <article
                    className={`vocabulary-entry${
                      item.resolved ? '' : ' is-unresolved'
                    }`}
                    key={`${item.kind}:${item.normalized}`}
                  >
                    <div className="vocabulary-entry__index">
                      {String(index + 1).padStart(2, '0')}
                    </div>

                    <div className="vocabulary-entry__main">
                      <div className="vocabulary-entry__headline">
                        <div>
                          <h2>{item.text}</h2>
                          <span>
                            {item.kind === 'phrase'
                              ? `${item.components.length} 个组成词`
                              : item.phonetic || '音标待补充'}
                          </span>
                        </div>
                        <div className="vocabulary-entry__labels">
                          <span
                            className={`lexeme-kind lexeme-kind--${item.kind}`}
                          >
                            {item.kind === 'phrase' ? '词组' : '单词'}
                          </span>
                          <span className="part-of-speech">
                            {item.partOfSpeech}
                          </span>
                        </div>
                      </div>

                      <p className="vocabulary-entry__meaning">
                        {item.zhMeaning}
                      </p>
                      <p className="vocabulary-entry__definition">
                        {item.enDefinition}
                      </p>

                      {!item.resolved &&
                        item.components.length > 0 && (
                          <div className="vocabulary-components">
                            <strong>逐词理解</strong>
                            <div>
                              {item.components.map((entry, index) => (
                                <span
                                  key={`${entry.token}-${index}`}
                                >
                                  <b>{entry.token}</b>
                                  {entry.zhMeaning}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                      <div className="vocabulary-sources">
                        {item.sources.map((source) => (
                          <div
                            className="vocabulary-source"
                            key={`${source.articleId}-${source.kind}-${source.normalized}-${source.markedAt}`}
                          >
                            <div className="vocabulary-source__meta">
                              <span>{source.editionDate}</span>
                              <span>{source.source}</span>
                              <strong>
                                {source.articleTitleZh}
                              </strong>
                              <button
                                type="button"
                                onClick={() =>
                                  removeLexeme(
                                    source.articleId,
                                    source.kind,
                                    source.normalized,
                                  )
                                }
                                aria-label={`从${source.articleTitleZh}移除 ${item.text}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            <p>“{source.context}”</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
