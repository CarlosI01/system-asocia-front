import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/fraunces'
import App from '@/App'
import '@/index.css'
import '@/styles/dashboard.css'
import '@/styles/pages.css'
import '@/styles/connected.css'
import '@/styles/admin-legacy.css'
import '@/styles/ficha-inscripcion.css'

createRoot(document.getElementById('root')!).render(<App />)
