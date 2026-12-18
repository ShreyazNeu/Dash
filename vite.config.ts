import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({mode})=>({
  plugins: [react(), tailwindcss(), mode!=='desktop' && VitePWA({
    registerType:'autoUpdate',
    manifest:{
      name:'vOS',short_name:'vOS',start_url:'/',display:'standalone',
      theme_color:'#101619',background_color:'#0c0f13',
      icons:[192,512].map(n=>({src:'/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png'}))
    },
    workbox:{globPatterns:['**/*.{js,css,html,png,svg}']}
  })],
  server: { host: '127.0.0.1', port: 5173, strictPort: true, watch:{ignored:['**/work/edge-tests/**']} },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
}))
