import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/studio/library", destination: "/wardrobe", permanent: true },
      { source: "/library", destination: "/wardrobe", permanent: true },
    ]
  },
}

export default nextConfig
