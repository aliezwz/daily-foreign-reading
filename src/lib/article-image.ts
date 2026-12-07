import type { Topic } from '../types'

const topicFallbackImages: Record<Topic, string> = {
  finance: '/images/hainan-trade.svg',
  technology: '/images/biopharma.svg',
  culture: '/images/calligraphy.svg',
  history: '/images/calligraphy.svg',
  society: '/images/calligraphy.svg',
}

export function fallbackImageForTopic(topic: Topic): string {
  return topicFallbackImages[topic]
}

export function articleImageUrl(
  source: string,
  useImageCdn = !import.meta.env.DEV,
): string {
  if (!useImageCdn || source.startsWith('/')) return source

  const params = new URLSearchParams({
    url: source,
    w: '960',
    h: '624',
    fit: 'cover',
    fm: 'webp',
    q: '82',
  })
  return `/.netlify/images?${params.toString()}`
}
