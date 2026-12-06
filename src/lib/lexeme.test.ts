import { describe, expect, it } from 'vitest'
import { latestEdition } from '../content'
import { resolveLexemeDefinition } from './lexeme'

const article = latestEdition.articles[0]

describe('选词与固定搭配解析', () => {
  it('解析单个英文单词', () => {
    const result = resolveLexemeDefinition(
      article,
      'businesses',
      'Hainan offers more opportunities for businesses.',
    )

    expect(result?.kind).toBe('word')
    expect(result?.lemma).toBe('business')
    expect(result?.resolved).toBe(true)
  })

  it('优先使用固定搭配释义', () => {
    const result = resolveLexemeDefinition(
      article,
      'put   down roots',
      'We made up our minds to put down roots in Fullsing.',
    )

    expect(result?.kind).toBe('phrase')
    expect(result?.normalized).toBe('put down roots')
    expect(result?.zhMeaning).toContain('扎根')
    expect(result?.resolved).toBe(true)
  })

  it('文章未单独配置时复用全局词组词典', () => {
    const result = resolveLexemeDefinition(
      { ...article, phrases: [] },
      'put down roots',
      'We made up our minds to put down roots in Fullsing.',
    )

    expect(result?.kind).toBe('phrase')
    expect(result?.resolved).toBe(true)
    expect(result?.zhMeaning).toContain('扎根')
  })

  it('未收录词组不拼接虚构释义', () => {
    const result = resolveLexemeDefinition(
      article,
      'quality products',
      'We supply quality products at competitive prices.',
    )

    expect(result?.kind).toBe('phrase')
    expect(result?.resolved).toBe(false)
    expect(result?.zhMeaning).toBe('暂无固定短语释义')
    expect(result?.components).toHaveLength(2)
  })

  it('连字符复合词作为一个完整单词解析', () => {
    const word = resolveLexemeDefinition(
      article,
      'zero-tariff',
      'Zero-tariff imports reached a new total.',
    )
    const phrase = resolveLexemeDefinition(
      article,
      'zero-tariff imports',
      'Zero-tariff imports reached a new total.',
    )

    expect(word?.kind).toBe('word')
    expect(word?.zhMeaning).toBe('零关税的')
    expect(phrase?.kind).toBe('phrase')
    expect(phrase?.zhMeaning).toBe('零关税进口')
  })
})
