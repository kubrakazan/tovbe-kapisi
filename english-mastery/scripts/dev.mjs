// API sunucusu + Vite geliştirme sunucusu
import { spawn } from 'node:child_process'
const run = (cmd, args) => spawn(cmd, args, { stdio: 'inherit' })
const children = [run(process.execPath, ['--no-warnings', 'server/index.mjs']), run(process.execPath, ['node_modules/vite/bin/vite.js'])]
for (const c of children) c.on('exit', (code) => { children.forEach((x) => x.kill()); process.exit(code ?? 0) })
