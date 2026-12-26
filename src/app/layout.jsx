import './globals.css';
import GlobalRootShell from '@/components/GlobalRootShell';

export const metadata = {
  title: 'EduManage Pro — School Management System',
  description:
    'Unified school campus portal for academics, fees, attendance, mock tests, participation forms, and live bus tracking.',
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#F2F5F8] text-slate-800 antialiased"
      >
        <GlobalRootShell>{children}</GlobalRootShell>
      </body>
    </html>
  );
}
