import { defineConfig } from 'vitest/config'

// 测试不启动每日内容插件，避免网络任务和开发服务器句柄残留。
export default defineConfig({
  test: {
    environment: 'node',
  },
})
