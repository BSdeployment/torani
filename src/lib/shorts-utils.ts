import { siteConfig } from "@/config/site";

/**
 * כתובת תמונה מה-frontmatter (img_src):
 *  - קישור מלא (https://...) או data: – כמות שהוא
 *  - נתיב מקומי מתיקיית public (/images/a.jpg או images/a.jpg) – מתווספת לו תת-הכתובת של האתר (basePath)
 */
export function resolveImageSrc(src: string): string {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) return src;
  return `${siteConfig.basePath}${src.startsWith("/") ? "" : "/"}${src}`;
}
