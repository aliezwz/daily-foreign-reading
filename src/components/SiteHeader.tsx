import {
  BookOpenText,
  NotebookPen,
  PenLine,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useLearningStore } from '../store/useLearningStore'
import { deriveVocabulary } from '../lib/vocabulary'

export function SiteHeader() {
  const marksByArticle = useLearningStore(
    (state) => state.marksByArticle,
  )
  const vocabularyCount = deriveVocabulary(marksByArticle).length

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <NavLink className="brand" to="/" aria-label="晨读外刊首页">
          <span className="brand__seal" aria-hidden="true">
            晨
          </span>
          <span className="brand__text">
            <strong>晨读外刊</strong>
            <small>Daily Reader</small>
          </span>
        </NavLink>

        <nav className="site-nav" aria-label="主导航">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `site-nav__link${isActive ? ' is-active' : ''}`
            }
          >
            <BookOpenText size={17} strokeWidth={1.8} />
            今日阅读
          </NavLink>
          <NavLink
            to="/wordbook"
            className={({ isActive }) =>
              `site-nav__link${isActive ? ' is-active' : ''}`
            }
          >
            <NotebookPen size={17} strokeWidth={1.8} />
            生词页
            <span className="site-nav__count">{vocabularyCount}</span>
          </NavLink>
        </nav>

        <div className="site-header__mark" aria-hidden="true">
          <PenLine size={18} strokeWidth={1.5} />
          <span>Read slowly, remember deeply.</span>
        </div>
      </div>
    </header>
  )
}
