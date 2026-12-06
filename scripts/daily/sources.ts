import type { Topic } from '../../src/types'

export interface DailySource {
  id: string
  name: string
  nameZh: string
  feedUrl: string
  homeUrl: string
  defaultTopic: Topic
  preferredKeywords: string[]
  avoidKeywords: string[]
}

// 默认来源刻意覆盖国际议题、数据报道和文化科技三个方向。
export const dailySources: DailySource[] = [
  {
    id: 'un-news',
    name: 'UN News',
    nameZh: '联合国新闻',
    feedUrl:
      'https://news.un.org/feed/subscribe/en/news/all/rss.xml',
    homeUrl: 'https://news.un.org/en/',
    defaultTopic: 'society',
    preferredKeywords: [
      'climate',
      'food',
      'education',
      'culture',
      'development',
      'health',
      'science',
      'water',
    ],
    avoidKeywords: [
      'podcast',
      'video',
      'obituary',
      'appointment',
    ],
  },
  {
    id: 'our-world-in-data',
    name: 'Our World in Data',
    nameZh: 'Our World in Data',
    feedUrl: 'https://ourworldindata.org/atom.xml',
    homeUrl: 'https://ourworldindata.org/',
    defaultTopic: 'society',
    preferredKeywords: [
      'health',
      'education',
      'technology',
      'energy',
      'food',
      'climate',
      'people',
      'world',
      'ai',
    ],
    avoidKeywords: [
      'hiring',
      'jobs',
      'careers',
      'team',
    ],
  },
  {
    id: 'the-conversation',
    name: 'The Conversation',
    nameZh: 'The Conversation',
    feedUrl:
      'https://theconversation.com/global/articles.atom',
    homeUrl: 'https://theconversation.com/global',
    defaultTopic: 'culture',
    preferredKeywords: [
      'science',
      'technology',
      'education',
      'culture',
      'history',
      'health',
      'language',
      'climate',
      'business',
    ],
    avoidKeywords: [
      'trump',
      'election',
      'israel',
      'gaza',
      'ukraine',
      'war',
      'killed',
      'attack',
    ],
  },
  {
    id: 'science-daily',
    name: 'ScienceDaily',
    nameZh: 'ScienceDaily',
    feedUrl:
      'https://www.sciencedaily.com/rss/top/science.xml',
    homeUrl: 'https://www.sciencedaily.com/',
    defaultTopic: 'technology',
    preferredKeywords: [
      'research',
      'scientists',
      'study',
      'science',
      'health',
      'climate',
      'brain',
      'ancient',
      'technology',
    ],
    avoidKeywords: [
      'advertisement',
      'podcast',
      'video',
      'war',
      'attack',
    ],
  },
]
