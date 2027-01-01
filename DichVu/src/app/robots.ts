import type { MetadataRoute } from "next";

const BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://daitruongstore.fly.dev").replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api", "/checkout", "/order-success", "/topup", "/preview"],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
