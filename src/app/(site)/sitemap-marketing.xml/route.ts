import { marketingUrls } from "@/lib/marketing-urls";
import { SITE_URL } from "@/lib/site";

// Every indexable marketing route. Which ones, and why the list is derived
// rather than hand-kept, is in `src/lib/marketing-urls.ts`.
export const dynamic = "force-static";

export function GET() {
  const lastmod = new Date().toISOString();
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${marketingUrls()
  .map((route) => {
    const loc = route === "/" ? SITE_URL : `${SITE_URL}${route}`;
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`;
  })
  .join("\n")}
</urlset>
`;

  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
