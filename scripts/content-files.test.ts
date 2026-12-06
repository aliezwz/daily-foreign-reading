import { describe, expect, it } from 'vitest'
import { formatLocalDate } from './content-files'

describe('每日内容日期', () => {
  it('按上海时区跨过 UTC 日期边界', () => {
    expect(
      formatLocalDate(
        new Date('2026-12-06T15:59:00.000Z'),
      ),
    ).toBe('2026-12-06')
    expect(
      formatLocalDate(
        new Date('2026-12-06T16:01:00.000Z'),
      ),
    ).toBe('2026-12-07')
  })
})
