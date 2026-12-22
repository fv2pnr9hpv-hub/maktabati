import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Sans_Arabic } from 'next/font/google'
import { SplashScreen } from '@/components/splash-screen'
import './globals.css'

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-arabic',
})

export const metadata: Metadata = {
  title: 'مكتبتي — مكتبتك الشخصية',
  description: 'مكتبتك الشخصية وقائمة مطلوباتك من الكتب العربية والإنجليزية في مكان واحد.',
  generator: 'v0.app',
  applicationName: 'مكتبتي',
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
  icons: {
    icon: [
      { url: '/icon-32.png?v=4', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png?v=4', sizes: '192x192', type: 'image/png' },
    ],
    apple: { url: '/apple-icon.png?v=4', sizes: '180x180' },
  },
  appleWebApp: {
    capable: true,
    title: 'مكتبتي',
    statusBarStyle: 'default',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FAF8F5',
  colorScheme: 'light',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ar" dir="rtl" className={`${plexArabic.variable} bg-background`}>
      <body className="font-sans antialiased">
        {children}
        <SplashScreen />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
