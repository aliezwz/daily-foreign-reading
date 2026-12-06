import { getStore } from '@netlify/blobs'
import type { Config } from '@netlify/functions'

const maxSnapshotBytes = 250_000
const syncCodePattern = /^[A-F0-9]{40}$/
const deviceIdPattern = /^[A-F0-9]{32}$/

interface LexemeMark {
  kind: 'word' | 'phrase'
  text: string
  normalized: string
  lemma: string
  context: string
  markedAt: string
}

interface LearningSnapshot {
  marksByArticle: Record<string, LexemeMark[]>
  removedAtByMark: Record<string, string>
}

interface StoredLearningRecord {
  deviceId: string
  updatedAt: string
  snapshot: LearningSnapshot
}

const store = getStore({
  name: 'daily-reader-learning',
  consistency: 'strong',
})

function json(
  body: unknown,
  status = 200,
): Response {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
    },
  })
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function sanitizeSnapshot(value: unknown): LearningSnapshot | null {
  if (!value || typeof value !== 'object') return null

  const candidate = value as {
    marksByArticle?: unknown
    removedAtByMark?: unknown
  }
  if (
    !candidate.marksByArticle ||
    typeof candidate.marksByArticle !== 'object' ||
    Array.isArray(candidate.marksByArticle)
  ) {
    return null
  }

  const marksByArticle: Record<string, LexemeMark[]> = {}
  for (const [articleId, rawMarks] of Object.entries(
    candidate.marksByArticle as Record<string, unknown>,
  )) {
    if (!articleId || !Array.isArray(rawMarks)) continue

    const marks = rawMarks
      .slice(0, 2_000)
      .map((rawMark): LexemeMark | null => {
        if (!rawMark || typeof rawMark !== 'object') return null
        const mark = rawMark as Record<string, unknown>
        const kind =
          mark.kind === 'phrase' ? 'phrase' : 'word'
        const normalized = stringValue(mark.normalized).slice(
          0,
          300,
        )
        const markedAt = stringValue(mark.markedAt)
        if (!normalized || !Number.isFinite(Date.parse(markedAt))) {
          return null
        }

        return {
          kind,
          text: stringValue(mark.text).slice(0, 300),
          normalized,
          lemma: stringValue(mark.lemma).slice(0, 300),
          context: stringValue(mark.context).slice(0, 2_000),
          markedAt,
        }
      })
      .filter((mark): mark is LexemeMark => Boolean(mark))

    marksByArticle[articleId] = marks
  }

  const removedAtByMark: Record<string, string> = {}
  if (
    candidate.removedAtByMark &&
    typeof candidate.removedAtByMark === 'object' &&
    !Array.isArray(candidate.removedAtByMark)
  ) {
    for (const [key, rawTimestamp] of Object.entries(
      candidate.removedAtByMark as Record<string, unknown>,
    ).slice(0, 20_000)) {
      const removedAt = stringValue(rawTimestamp)
      if (Number.isFinite(Date.parse(removedAt))) {
        removedAtByMark[key.slice(0, 1_000)] = removedAt
      }
    }
  }

  return { marksByArticle, removedAtByMark }
}

async function profilePrefix(req: Request): Promise<string | null> {
  const syncCode = (
    req.headers.get('x-reader-sync-code') ?? ''
  ).toUpperCase()
  if (!syncCodePattern.test(syncCode)) return null

  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(syncCode),
  )
  return Array.from(new Uint8Array(digest), (value) =>
    value.toString(16).padStart(2, '0'),
  ).join('')
}

export default async (req: Request): Promise<Response> => {
  const prefix = await profilePrefix(req)
  if (!prefix) {
    return json({ error: '同步码无效。' }, 401)
  }

  if (req.method === 'GET') {
    const { blobs } = await store.list({
      prefix: `${prefix}/devices/`,
    })
    const records = await Promise.all(
      blobs.map(async (blob) => {
        const raw = await store.get(blob.key, {
          type: 'json',
          consistency: 'strong',
        })
        if (!raw || typeof raw !== 'object') return null

        const record = raw as Record<string, unknown>
        const snapshot = sanitizeSnapshot(record.snapshot)
        const deviceId = stringValue(record.deviceId)
        if (!snapshot || !deviceIdPattern.test(deviceId)) {
          return null
        }

        return {
          deviceId,
          updatedAt: stringValue(record.updatedAt),
          snapshot,
        } satisfies StoredLearningRecord
      }),
    )

    return json({
      records: records.filter(
        (record): record is StoredLearningRecord =>
          record !== null,
      ),
    })
  }

  if (req.method === 'PUT') {
    const deviceId = (
      req.headers.get('x-reader-device-id') ?? ''
    ).toUpperCase()
    if (!deviceIdPattern.test(deviceId)) {
      return json({ error: '设备标识无效。' }, 400)
    }

    const body = await req.text()
    if (body.length > maxSnapshotBytes) {
      return json({ error: '学习记录过大，暂时无法同步。' }, 413)
    }

    let payload: unknown
    try {
      payload = JSON.parse(body)
    } catch {
      return json({ error: '同步请求不是有效 JSON。' }, 400)
    }

    const snapshot = sanitizeSnapshot(
      (payload as { snapshot?: unknown } | null)?.snapshot,
    )
    if (!snapshot) {
      return json({ error: '学习记录格式无效。' }, 400)
    }

    const record: StoredLearningRecord = {
      deviceId,
      updatedAt: new Date().toISOString(),
      snapshot,
    }
    await store.setJSON(
      `${prefix}/devices/${deviceId}`,
      record,
    )

    return json({ savedAt: record.updatedAt })
  }

  return json({ error: '不支持此请求方法。' }, 405)
}

export const config: Config = {
  path: '/api/sync',
  method: ['GET', 'PUT'],
  rateLimit: {
    action: 'rate_limit',
    aggregateBy: ['ip'],
    windowSize: 60,
    windowLimit: 60,
  },
}
