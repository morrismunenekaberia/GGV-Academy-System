import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GGV Academy — Live Pitch Demo',
  description: 'Minimal multi-device full-stack demo (synthetic data only)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
