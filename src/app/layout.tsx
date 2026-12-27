import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { PortfolioProvider } from "@/context/PortfolioContext";
import { PersistentHeader } from "@/components/PersistentHeader";
import { PageTransition } from "@/components/PageTransition";
import { LaunchScreen } from "@/components/LaunchScreen";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "MyWealth",
  description: "A clearer view of everything you're building.",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
        <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} antialiased`} suppressHydrationWarning>
          <head>
            <script
              dangerouslySetInnerHTML={{
                __html: `(function(){try{var t=localStorage.getItem('mywealth_theme');if(t==='dark'){document.documentElement.setAttribute('data-theme','dark');document.documentElement.classList.add('dark');}else{document.documentElement.setAttribute('data-theme','light');document.documentElement.classList.remove('dark');}if(location.pathname!=='/login'&&!sessionStorage.getItem('mywealth_launched')&&localStorage.getItem('mywealth_current_user')){document.documentElement.classList.add('launch-pending');}}catch(e){}})();`,
              }}
            />
          </head>
          <body className="min-h-screen flex flex-col">
            <PortfolioProvider>
              <LaunchScreen />
              <PersistentHeader />
              <PageTransition>{children}</PageTransition>
            </PortfolioProvider>
          </body>
        </html>
        );
}
