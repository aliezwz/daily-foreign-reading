import { describe, expect, it } from 'vitest'
import { resolveEdition } from '.'

describe('每日内容选择', () => {
  it('优先展示当天已编辑内容', () => {
    const result = resolveEdition(new Date(2026, 11, 6))
    expect(result.edition.date).toBe('2026-12-06')
    expect(result.isLatestFallback).toBe(false)
    expect(result.edition.articles).toHaveLength(3)
  })

  it('能够读取新加入的期次', () => {
    const result = resolveEdition(new Date(2026, 11, 7))
    expect(result.edition.date).toBe('2026-12-07')
    expect(result.isLatestFallback).toBe(false)
    expect(result.edition.articles[0].source).toBe(
      'Our World in Data',
    )
  })

  it('没有当天内容时回退到最近一期', () => {
    const result = resolveEdition(new Date(2026, 11, 8))
    expect(result.edition.date).toBe('2026-12-07')
    expect(result.isLatestFallback).toBe(true)
  })
})
