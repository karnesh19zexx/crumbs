import type { Metadata, Viewport } from 'next';
import { Fredoka, Nunito } from 'next/font/google';
import { MotionProvider } from '@/components/MotionProvider';
import { SoundProvider } from '@/components/SoundProvider';
import './globals.css';

const fredoka = Fredoka({ subsets: ['latin'], variable: '--font-fredoka', display: 'swap' });
const nunito = Nunito({ subsets: ['latin'], variable: '--font-nunito', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: process.env.APP_URL ? new URL(process.env.APP_URL) : undefined,
  title: {
    default: 'Crumbs — split it, down to the last bit',
    template: '%s · Crumbs',
  },
  description:
    'Crumbs splits group expenses down to the last bit. The organiser adds expenses and shares a link. Friends open it, see what they owe and pay by UPI. No sign-up for friends.',
  applicationName: 'Crumbs',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Crumbs', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fff8ec' },
    { media: '(prefers-color-scheme: dark)', color: '#17110d' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${nunito.variable} ${fredoka.variable}`}>
      <body className="min-h-dvh antialiased">
        <MotionProvider>
          <SoundProvider>{children}</SoundProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
