import type { Metadata } from 'next';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import Providers from '../shared/theme/Providers';
import './globals.css';

export const metadata: Metadata = { title: 'Train Dhaba Menu Import Lab', description: 'Excel and CSV to validated individual multipart menu-item requests.' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><AppRouterCacheProvider><Providers>{children}</Providers></AppRouterCacheProvider></body></html>;
}
