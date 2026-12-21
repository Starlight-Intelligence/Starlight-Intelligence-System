import type { MetadataRoute } from "next";

const HOST = "https://starlightintelligence.org";

const AI_CRAWLERS = [
  "OAI-SearchBot",
  "Claude-SearchBot",
  "GPTBot",
  "Google-Extended",
  "CCBot",
  "PerplexityBot",
];

export default function robots(): MetadataRoute.Robots {
  const disallow = ["/api/internal/"];
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
      {
        userAgent: AI_CRAWLERS,
        allow: "/",
        disallow,
      },
    ],
    sitemap: `${HOST}/sitemap.xml`,
    host: HOST,
  };
}
