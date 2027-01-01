import type { NextConfig } from "next";

const noIndex = { key: "X-Robots-Tag", value: "noindex, nofollow" };

const config: NextConfig = {
  // The sticker prints a short link such as /7K4P2M. It opens the emergency page.
  async rewrites() {
    return [{ source: "/SCAN", destination: "/scan" }, { source: "/:code([A-HJ-NP-Z2-9]{6})", destination: "/s/:code" }];
  },
  async redirects() {
    return [{ source: "/find", destination: "/scan?help=1", permanent: false }, { source: "/app/:path*", destination: "/owner/:path*", permanent: false }, { source: "/start", destination: "/buy", permanent: false }, { source: "/login", destination: "/owner", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      { source: "/s/:path*", headers: [noIndex] },
      { source: "/m/:path*", headers: [noIndex] },
      { source: "/family/:path*", headers: [noIndex] },
      { source: "/owner/:path*", headers: [noIndex] },
      { source: "/sales", headers: [noIndex] },
      { source: "/r/:path*", headers: [noIndex] },
      // Google's sign-in button needs to see which site it is on.
      { source: "/admin/:path*", headers: [noIndex, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] },
    ];
  },
};
export default config;
