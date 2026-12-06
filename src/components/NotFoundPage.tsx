import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SiteHeader } from './SiteHeader'

export function NotFoundPage() {
  return (
    <>
      <SiteHeader />
      <main className="empty-page">
        <span className="empty-page__mark">404</span>
        <h1>这一页没有文章</h1>
        <p>链接可能已经变化，回到今日阅读继续。</p>
        <Link className="primary-button" to="/">
          <ArrowLeft size={17} />
          返回今日阅读
        </Link>
      </main>
    </>
  )
}
