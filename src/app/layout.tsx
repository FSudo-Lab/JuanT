import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'JuanT',
    template: '%s | JuanT',
  },
  description: 'JuanT employee and HR workspace',
  generator: 'JuanT',
  metadataBase: new URL('https://juant-xi.vercel.app'),
  openGraph: {
    type: 'website',
    siteName: 'JuanT',
    title: 'JuanT',
    description: 'JuanT employee and HR workspace',
    images: [{ url: '/JuanT%20Logo.jpeg', alt: 'JuanT logo' }],
  },
  twitter: {
    card: 'summary',
    title: 'JuanT',
    description: 'JuanT employee and HR workspace',
    images: [{ url: '/JuanT%20Logo.jpeg', alt: 'JuanT logo' }],
  },
  icons: {
    icon: '/JuanT%20Logo.jpeg',
    apple: '/JuanT%20Logo.jpeg',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'white' },
    { media: '(prefers-color-scheme: dark)', color: 'black' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
