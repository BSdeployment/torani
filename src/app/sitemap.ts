import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getAllPosts } from "@/lib/posts";
import { getAllShorts } from "@/lib/shorts";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = `${siteConfig.url}${siteConfig.basePath}`;
  const pages = ["/", "/articles/", "/content/","/shorts/", "/books/", "/media/", "/contact/"].map((p) => ({ url: `${base}${p}` }));
  const shorts = getAllShorts().map((s) => ({
  url: `${base}/shorts/${encodeURIComponent(s.slug)}/`,
  lastModified: s.date,
}));
  const posts = getAllPosts().map((post) => ({
    url: `${base}/articles/${encodeURIComponent(post.slug)}/`,
    lastModified: post.date,
  }));
  return [...pages, ...posts,...shorts];
}
