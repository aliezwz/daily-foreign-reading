import { describe, expect, it } from 'vitest'
import { articleImageUrl, fallbackImageForTopic } from './article-image'

describe('文章配图地址', () => {
  it('把远程图片交给 Netlify Image CDN 代理', () => {
    const result = articleImageUrl(
      'https://example.com/photo.jpg?a=1&b=2',
      true,
    )

    expect(result).toContain('/.netlify/images?')
    expect(result).toContain(
      'url=https%3A%2F%2Fexample.com%2Fphoto.jpg%3Fa%3D1%26b%3D2',
    )
    expect(result).toContain('fit=cover')
  })

  it('本地图片保持原地址', () => {
    expect(articleImageUrl('/images/example.svg', true)).toBe(
      '/images/example.svg',
    )
  })

  it('每个主题都有可用的本地兜底图', () => {
    expect(fallbackImageForTopic('society')).toBe(
      '/images/calligraphy.svg',
    )
    expect(fallbackImageForTopic('technology')).toBe(
      '/images/biopharma.svg',
    )
  })
})
