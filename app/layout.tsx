import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ServiceWorkerRegistration } from "./components/ServiceWorkerRegistration";
import { LanguageProvider, FloatingLanguageToggle } from "./components/LanguageContext";
import { AiConsentGate } from "./components/AiConsentGate";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "My HVACR Tool — Field Diagnostic Platform",
  description: "My HVACR Tool — AI-powered diagnostic platform for HVAC/R field technicians.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "My HVACR Tool",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f1f3d",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="HVAC/R Pro" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
        {/* Read language before React hydrates */}
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            var l = localStorage.getItem('mhvacr_lang');
            if (l === 'es') document.documentElement.setAttribute('data-lang', 'es');
          } catch(e) {}
        `}} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <ServiceWorkerRegistration />
        <LanguageProvider>
          {children}
          <FloatingLanguageToggle />
          <AiConsentGate />
        </LanguageProvider>
      </body>
    </html>
  );
}