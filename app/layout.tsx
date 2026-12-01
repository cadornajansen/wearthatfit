import type { Metadata } from "next"
import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { Geist_Mono, Inter } from "next/font/google"
import { siteName, siteOrigin } from "@/lib/site-metadata"
import { Fragment } from "react"
import { OutsideComponentLab } from "@/components/outside-component-lab"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils";

const inter = Inter({subsets:['latin'],variable:'--font-sans'})

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: siteName,
  applicationName: siteName,
  appleWebApp: { title: siteName, capable: true },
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

const TelemetryBoundary = process.env.NODE_ENV === "development" ? OutsideComponentLab : Fragment

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased has-[[data-landing-page]]:[scrollbar-width:thin] has-[[data-landing-page]]:[scrollbar-color:rgb(49_51_50/50%)_transparent]",
        fontMono.variable, "font-sans", inter.variable
      )}
    >
      <head>
        <TelemetryBoundary>
        <script
          defer
          src="https://www.ship-or-die.com/hackathon/verify.js"
          data-site="7c8683fc95c9c4f6749ded53e66bd0000353623f"
        />
        </TelemetryBoundary>
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
        <TelemetryBoundary>
          <Analytics />
          <SpeedInsights />
        </TelemetryBoundary>
      </body>
    </html>
  )
}
