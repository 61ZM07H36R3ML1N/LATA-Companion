import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import PwaLifecycle from './components/shared/PwaLifecycle.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <PwaLifecycle />
  </StrictMode>,
)
