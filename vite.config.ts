import { execFile } from 'node:child_process'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

function dailyContentPlugin(): Plugin {
  return {
    name: 'daily-content-refresh',
    configureServer(server) {
      const projectRoot = import.meta.dirname
      const tsxCli = resolve(
        projectRoot,
        'node_modules/tsx/dist/cli.mjs',
      )
      const ensureScript = resolve(
        projectRoot,
        'scripts/ensure-daily-content.ts',
      )
      let timer: ReturnType<typeof setTimeout> | undefined

      const ensureContent = () => {
        execFile(
          process.execPath,
          [tsxCli, ensureScript],
          { cwd: projectRoot },
          (error, stdout, stderr) => {
            if (stdout.trim()) server.config.logger.info(stdout.trim())
            if (stderr.trim()) server.config.logger.warn(stderr.trim())
            if (error) {
              server.config.logger.warn(
                `每日内容检查失败：${error.message}`,
              )
            }
          },
        )
      }

      const scheduleMidnight = () => {
        const now = new Date()
        const nextDay = new Date(now)
        nextDay.setHours(24, 0, 2, 0)
        timer = setTimeout(() => {
          ensureContent()
          scheduleMidnight()
        }, nextDay.getTime() - now.getTime())
      }

      ensureContent()
      scheduleMidnight()
      server.httpServer?.once('close', () => {
        if (timer) clearTimeout(timer)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), dailyContentPlugin()],
  server: {
    watch: {
      ignored: ['**/tmp/**'],
    },
  },
})
