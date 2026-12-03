import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { siteConfig } from "@/config/site";
import { markdownToHtml } from "./markdown";
import { stripMarkdown, truncateWords } from "./markdown-text";
import { buildSlug } from "./slug.mjs";

/**
 * פוסטים קצרים: קבצי Markdown ב-content/posts/קצרים (ובכל תיקיות המשנה שבתוכה).
 * מערכת נפרדת מהמאמרים – תאריך ה-frontmatter קובע את הסדר (מהחדש לישן).
 *
 * frontmatter:  title, date, tags, excerpt, pdf_link (אופציונלי), img_src (אופציונלי)
 */
const SHORTS_DIR = path.join(process.cwd(), "content", "posts", siteConfig.shortsFolder);
const FILE_RE = /^(?:(\d{4}-\d{2}-\d{2})-)?(.+)\.mdx?$/;

export type ShortMeta = {
  slug: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  tags: string[];
  /** התיאור המוצג בכרטיס ומשמש לחיפוש (excerpt, או תחילת הפוסט אם אין) */
  description: string;
  /** כתובת התמונה (אופציונלי) – ראו resolveImageSrc */
  imgSrc?: string;
  pdfLink?: string;
};

type Loaded = { meta: ShortMeta; content: string };

function listFiles(dir = SHORTS_DIR): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name.startsWith(".") ? [] : listFiles(full);
    return FILE_RE.test(entry.name) && entry.name.toLowerCase() !== "readme.md" ? [path.relative(SHORTS_DIR, full)] : [];
  });
}

function toIsoDate(value: unknown, fallback: string): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  return fallback;
}

function toTags(value: unknown): string[] {
  const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  return list.map((t) => String(t).trim()).filter(Boolean);
}

function readShort(file: string): Loaded | null {
  const m = FILE_RE.exec(path.basename(file));
  if (!m) return null;
  const [, fileDate = "", name] = m;
  const full = path.join(SHORTS_DIR, file);
  const { data, content } = matter(fs.readFileSync(full, "utf8"));
  if (data.published === false) return null;

  const date = toIsoDate(data.date, fileDate || fs.statSync(full).mtime.toISOString().slice(0, 10));
  const description =
    typeof data.excerpt === "string" && data.excerpt.trim()
      ? stripMarkdown(data.excerpt)
      : truncateWords(stripMarkdown(content.replace(/^\s*#\s+.*$/m, "")), 40);

  return {
    content,
    meta: {
      slug: buildSlug({ date, fileName: name, frontmatterSlug: typeof data.slug === "string" ? data.slug : undefined }),
      title: String(data.title ?? name.replace(/-/g, " ")),
      date,
      tags: toTags(data.tags),
      description,
      imgSrc: typeof data.img_src === "string" && data.img_src.trim() ? data.img_src.trim() : undefined,
      pdfLink: typeof data.pdf_link === "string" && data.pdf_link.trim() ? data.pdf_link.trim() : undefined,
    },
  };
}

let cache: Loaded[] | null = null;

function loadAll(): Loaded[] {
  if (cache) return cache;
  const seen = new Map<string, string>();
  cache = listFiles()
    .map((file) => {
      const parsed = readShort(file);
      if (!parsed) return null;
      const dup = seen.get(parsed.meta.slug);
      if (dup) throw new Error(`slug כפול בקצרים "${parsed.meta.slug}": ${dup} ו-${file}`);
      seen.set(parsed.meta.slug, file);
      return parsed;
    })
    .filter((p): p is Loaded => p !== null)
    .sort((a, b) =>
      a.meta.date < b.meta.date ? 1 : a.meta.date > b.meta.date ? -1 : a.meta.slug.localeCompare(b.meta.slug, "he")
    );
  return cache;
}

/** כל הפוסטים הקצרים (מטא-דאטה בלבד), מהחדש לישן לפי date */
export function getAllShorts(): ShortMeta[] {
  return loadAll().map((p) => p.meta);
}

/** פוסט קצר עם ה-HTML שלו, ושכניו ברשימה: previous = חדש יותר, next = ישן יותר */
export async function getShortBySlug(slug: string) {
  const all = loadAll();
  const i = all.findIndex((p) => p.meta.slug === slug);
  if (i < 0) return null;
  return {
    ...all[i].meta,
    html: await markdownToHtml(all[i].content),
    newer: i > 0 ? all[i - 1].meta : null,
    older: i < all.length - 1 ? all[i + 1].meta : null,
  };
}
