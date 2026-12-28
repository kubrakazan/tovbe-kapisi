import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { HOSTED } from './lib/env.ts'

createRoot(document.getElementById('root')!).render(<App />)
if ('serviceWorker' in navigator && import.meta.env.PROD && !HOSTED) void navigator.serviceWorker.register('./sw.js')
