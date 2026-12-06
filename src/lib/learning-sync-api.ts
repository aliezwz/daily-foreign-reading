import type {
  CloudLearningRecord,
  LearningSnapshot,
} from './learning-sync'

interface SyncHeaders {
  syncCode: string
  deviceId: string
}

async function responseError(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as {
      error?: unknown
    }
    if (typeof payload.error === 'string') {
      return payload.error
    }
  } catch {
    // 非 JSON 响应只展示状态码。
  }
  return `同步服务返回 ${response.status}`
}

function requestHeaders({
  syncCode,
  deviceId,
}: SyncHeaders): HeadersInit {
  return {
    'X-Reader-Sync-Code': syncCode,
    'X-Reader-Device-Id': deviceId,
  }
}

export async function pullCloudLearningRecords(
  headers: SyncHeaders,
): Promise<CloudLearningRecord[]> {
  const response = await fetch('/api/sync', {
    method: 'GET',
    headers: requestHeaders(headers),
    cache: 'no-store',
    credentials: 'same-origin',
  })

  if (!response.ok) {
    throw new Error(await responseError(response))
  }

  const payload = (await response.json()) as {
    records?: unknown
  }
  if (!Array.isArray(payload.records)) {
    throw new Error('同步服务返回的数据格式不正确。')
  }

  return payload.records as CloudLearningRecord[]
}

export async function pushCloudLearningSnapshot(
  headers: SyncHeaders,
  snapshot: LearningSnapshot,
): Promise<void> {
  const response = await fetch('/api/sync', {
    method: 'PUT',
    headers: {
      ...requestHeaders(headers),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ snapshot }),
    cache: 'no-store',
    credentials: 'same-origin',
  })

  if (!response.ok) {
    throw new Error(await responseError(response))
  }
}
