import type { Metadata } from 'next'
import { Archivo, Azeret_Mono } from 'next/font/google'
import './globals.css'

const ui = Archivo({
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
})

const mono = Azeret_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Prodizzy — founder inbound, ranked',
  description:
    'One link for investors, candidates, partners, and customers. Prodizzy ranks every request against the priorities you set, and shows the reasons behind the order.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ui.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
