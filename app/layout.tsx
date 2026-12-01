import type { Metadata } from "next"
import { Geist_Mono, Inter } from "next/font/google"
import { siteOrigin } from "@/lib/site-metadata"

import "./globals.css"
import { ContestTraffic } from "@/components/contest-traffic"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils";

const inter = Inter({subsets:['latin'],variable:'--font-sans'})

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  applicationName: "wearthat",
  appleWebApp: { title: "wearthat", capable: true },
  icons: {
    icon: [{ url: "/brand/icon.svg", sizes: "any", type: "image/svg+xml" }],
    apple: [120, 152, 167, 180].map((size) => ({
      url: `/brand/apple-touch-icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png",
    })),
  },
}

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased", fontMono.variable, "font-sans", inter.variable)}
    >
      <body>
        <ThemeProvider>{children}</ThemeProvider>
        <ContestTraffic />
      </body>
    </html>
  )
}
