import './globals.css'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'KSavicoGest | KS Ferme intégrée',
  description: 'Gestion intégrée des exploitations avicoles',
}

// Applique le thème mémorisé avant l'affichage pour éviter un flash de couleur.
const themeScript = `try{var t=localStorage.getItem('ks-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}`

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
