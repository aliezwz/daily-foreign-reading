import { describe, expect, it } from 'vitest'
import {
  buildHighlightSegments,
  cleanSelectedText,
  extractWords,
  getContextSentence,
  normalizePhrase,
  normalizeToken,
  splitText,
} from './text'
import type { LexemeMark } from '../types'

describe('英文文本处理', () => {
  it('规范化所有格和弯引号', () => {
    expect(normalizeToken("Company’s")).toBe('company')
    expect(normalizeToken('Readers')).toBe('readers')
  })

  it('按单词拆分并保留标点', () => {
    const fragments = splitText('A free-trade port, isn’t it?')
    expect(fragments.map((fragment) => fragment.text).join('')).toBe(
      'A free-trade port, isn’t it?',
    )
    expect(
      fragments.filter((fragment) => fragment.token).map((f) => f.token),
    ).toEqual(['a', 'free-trade', 'port', "isn't", 'it'])
  })

  it('提取单词并返回所在句', () => {
    const paragraph =
      'The first sentence is short. Calligraphy rewards patience and practice.'
    expect(extractWords(paragraph)).toContain('calligraphy')
    expect(getContextSentence(paragraph, 'patience')).toBe(
      'Calligraphy rewards patience and practice.',
    )
    expect(extractWords('zero-tariff imports')).toEqual([
      'zero-tariff',
      'imports',
    ])
  })

  it('清理并规范化多词选区', () => {
    expect(cleanSelectedText('  “Put   down roots,”  ')).toBe(
      'Put down roots',
    )
    expect(normalizePhrase('Put   down roots')).toBe('put down roots')
  })

  it('词组高亮优先于内部单词且不重叠', () => {
    const base = {
      context: 'They put down roots.',
      markedAt: '2026-12-06T00:00:00.000Z',
    }
    const marks: LexemeMark[] = [
      {
        ...base,
        kind: 'word',
        text: 'roots',
        normalized: 'roots',
        lemma: 'root',
      },
      {
        ...base,
        kind: 'phrase',
        text: 'put down roots',
        normalized: 'put down roots',
        lemma: 'put down roots',
      },
    ]

    const markedSegments = buildHighlightSegments(
      'They put down roots.',
      marks,
    ).filter((segment) => segment.mark)

    expect(markedSegments).toHaveLength(1)
    expect(markedSegments[0].text).toBe('put down roots')
    expect(markedSegments[0].mark?.kind).toBe('phrase')
  })
})
