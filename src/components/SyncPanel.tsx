import { useState } from 'react'
import {
  Cloud,
  CloudOff,
  Copy,
  KeyRound,
  RefreshCw,
} from 'lucide-react'
import {
  formatSyncCode,
  generateSyncCode,
  normalizeSyncCode,
} from '../lib/learning-sync'
import { useSyncStore } from '../store/useSyncStore'

function formatSyncTime(value: string | null): string {
  if (!value) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function SyncPanel() {
  const syncCode = useSyncStore((state) => state.syncCode)
  const status = useSyncStore((state) => state.status)
  const error = useSyncStore((state) => state.error)
  const lastSyncedAt = useSyncStore(
    (state) => state.lastSyncedAt,
  )
  const setSyncCode = useSyncStore((state) => state.setSyncCode)
  const disconnect = useSyncStore((state) => state.disconnect)
  const requestSync = useSyncStore((state) => state.requestSync)
  const [draft, setDraft] = useState('')
  const [notice, setNotice] = useState('')

  const normalizedDraft = normalizeSyncCode(draft)
  const draftIsValid = normalizedDraft.length === 40

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(
        formatSyncCode(syncCode),
      )
      setNotice('同步码已复制')
    } catch {
      setNotice('复制失败，请手动选择同步码')
    }
  }

  const statusText =
    status === 'syncing'
      ? '正在同步…'
      : status === 'error'
        ? error
        : status === 'synced'
          ? `已同步 · ${formatSyncTime(lastSyncedAt)}`
          : '已连接，等待同步'

  return (
    <section className="sync-panel" aria-labelledby="sync-title">
      <div className="sync-panel__heading">
        <span className="sync-panel__icon" aria-hidden="true">
          {syncCode ? <Cloud size={19} /> : <CloudOff size={19} />}
        </span>
        <div>
          <span className="sync-panel__kicker">
            Device sync
          </span>
          <h2 id="sync-title">跨设备学习档案</h2>
        </div>
      </div>

      {syncCode ? (
        <div className="sync-panel__connected">
          <div className="sync-code-field">
            <KeyRound size={16} aria-hidden="true" />
            <code>{formatSyncCode(syncCode)}</code>
            <button
              type="button"
              onClick={copyCode}
              aria-label="复制同步码"
            >
              <Copy size={15} />
            </button>
          </div>

          <div className="sync-panel__actions">
            <span
              className={`sync-status is-${status}`}
              role="status"
            >
              {statusText}
            </span>
            <button
              className="sync-action"
              type="button"
              onClick={requestSync}
              disabled={status === 'syncing'}
            >
              <RefreshCw
                size={15}
                className={
                  status === 'syncing' ? 'is-spinning' : undefined
                }
              />
              立即同步
            </button>
            <button
              className="sync-action sync-action--quiet"
              type="button"
              onClick={() => {
                disconnect()
                setNotice('已断开此设备，本地记录仍然保留')
              }}
            >
              断开此设备
            </button>
          </div>

          {notice && (
            <p className="sync-panel__notice" role="status">
              {notice}
            </p>
          )}

          <p className="sync-panel__hint">
            在另一台设备输入同一同步码即可合并记录。同步码相当于密码，请勿公开分享。
          </p>
        </div>
      ) : (
        <div className="sync-panel__setup">
          <p>
            生词默认只保存在当前浏览器。开启同步后，手机与电脑会共用同一份学习档案。
          </p>
          <div className="sync-panel__setup-actions">
            <button
              className="sync-primary"
              type="button"
              onClick={() => {
                setSyncCode(generateSyncCode())
                setNotice('')
              }}
            >
              <Cloud size={16} />
              生成新同步码
            </button>
            <span>或连接已有同步码</span>
          </div>
          <div className="sync-code-entry">
            <input
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value)
                setNotice('')
              }}
              placeholder="输入另一台设备上的同步码"
              aria-label="已有同步码"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              disabled={!draftIsValid}
              onClick={() => {
                setSyncCode(normalizedDraft)
                setDraft('')
              }}
            >
              连接并合并
            </button>
          </div>
          {draft && !draftIsValid && (
            <p className="sync-panel__error" role="status">
              同步码应为 40 位字母和数字。
            </p>
          )}
          {notice && (
            <p className="sync-panel__notice" role="status">
              {notice}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
