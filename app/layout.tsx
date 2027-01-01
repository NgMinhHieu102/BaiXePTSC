import type { Metadata, Viewport } from 'next'
import { Be_Vietnam_Pro, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const beVietnam = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-be-vietnam',
  display: 'swap',
})

const jetbrains = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'PTSC M&C — Bãi xe máy 1.524m² & 1.700m²',
  description: 'PetroVietnam Technical Services Corporation (PTSC) M&C Yard - Hai bản vẽ bãi xe máy: Bãi 1 (850 xe - 1.524m²) và Bãi 2 (1.200 xe - 1.700m²). Xem mặt bằng 2D, phối cảnh 3D, xuất SVG/PNG và in PDF A3.',
  generator: 'v0.app',
  icons: {
    icon: '/ptsc-logo.png',
    apple: '/ptsc-logo.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#e7e9e2',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${beVietnam.variable} ${jetbrains.variable}`}>
      <body className="bg-desk font-sans text-ink antialiased">{children}</body>
    </html>
  )
}
