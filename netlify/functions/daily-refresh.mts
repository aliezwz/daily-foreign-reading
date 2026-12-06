import type { Config } from '@netlify/functions'

export default async (req: Request): Promise<void> => {
  const buildHook = Netlify.env.get('DAILY_BUILD_HOOK_URL')
  if (!buildHook) {
    throw new Error('缺少 DAILY_BUILD_HOOK_URL 环境变量。')
  }

  let nextRun = ''
  try {
    const payload = (await req.json()) as {
      next_run?: unknown
    }
    nextRun =
      typeof payload.next_run === 'string'
        ? payload.next_run
        : ''
  } catch {
    // 定时函数通常带有 next_run；手动运行时不强求。
  }

  const response = await fetch(buildHook, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      trigger: 'daily-content-refresh',
      scheduledFor: nextRun,
    }),
  })

  if (!response.ok) {
    throw new Error(
      `触发每日构建失败：${response.status} ${response.statusText}`,
    )
  }
}

export const config: Config = {
  // 16:10 UTC 即次日 00:10（上海时间，UTC+8）。
  schedule: '10 16 * * *',
}
