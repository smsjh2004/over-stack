import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { useGameStore } from './store/useGameStore'
import { useRunStore } from './store/useRunStore'

// 개발 중 콘솔에서 상태를 확인·조작할 수 있도록 노출한다.
if (import.meta.env.DEV) {
  Object.assign(window, { __game: useGameStore, __run: useRunStore })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
