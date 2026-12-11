import type { Metadata } from 'next';
import { Geist, Geist_Mono, Silkscreen } from 'next/font/google';
import { AppChrome } from '@/components/AppChrome';
import './globals.css';

const geistSans = Geist({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-geist-sans',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-geist-mono',
});

const silkscreen = Silkscreen({
  subsets: ['latin'],
  weight: ['400', '700'],
  display: 'swap',
  variable: '--font-pixel',
});

export const metadata: Metadata = {
  title: 'EdTech Tools — Operations IDE',
  description: 'Local-first academic workflow utilities for Educational Technology operations',
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
};

/**
 * Runs before first paint (inline, synchronous) so the page never flashes the wrong theme.
 * Saved choice wins; otherwise default to Paradev Dark IDE.
 */
const THEME_SCRIPT = `(function(){var d;try{var t=localStorage.getItem('edtech-tools-theme');d=t?t==='dark':true}catch(e){d=true}document.documentElement.classList.toggle('dark',d)})()`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: the script above changes <html class> before React hydrates.
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${silkscreen.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="relative min-h-screen flex flex-col bg-canvas text-ink-2 font-sans antialiased">
        <AppChrome>{children}</AppChrome>
      </body>
    </html>
  );
}
