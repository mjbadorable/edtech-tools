import type { Metadata } from 'next';
import { Inter, Manrope } from 'next/font/google';
import { AppChrome } from '@/components/AppChrome';
import './globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });
// Display face for headings (self-hosted by next/font at build time: no runtime requests to Google).
const manrope = Manrope({ subsets: ['latin'], display: 'swap', variable: '--font-display', weight: ['600', '700', '800'] });

export const metadata: Metadata = {
  title: 'EdTech Tools — Operations Suite',
  description: 'Local-first academic workflow utilities for Educational Technology operations',
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
};

/**
 * Runs before first paint (inline, synchronous) so the page never flashes the wrong theme.
 * Saved choice wins; otherwise follow the OS; if storage is unavailable fall back to the OS, then dark.
 */
const THEME_SCRIPT = `(function(){var d;try{var t=localStorage.getItem('edtech-tools-theme');d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches}catch(e){d=true}document.documentElement.classList.toggle('dark',d)})()`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: the script above changes <html class> before React hydrates.
    <html lang="en" className={`${inter.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="relative min-h-screen flex flex-col bg-canvas text-ink-2">
        <AppChrome>{children}</AppChrome>
      </body>
    </html>
  );
}
