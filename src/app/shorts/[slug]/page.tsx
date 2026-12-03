import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import HebrewDate from "@/components/HebrewDate";
import Icon from "@/components/library/Icon";
import { getAllShorts, getShortBySlug } from "@/lib/shorts";
import { resolveImageSrc } from "@/lib/shorts-utils";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllShorts().map((s) => ({ slug: s.slug }));
}

function decodeSlug(slug: string) {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const post = await getShortBySlug(decodeSlug((await params).slug));
  if (!post) return {};
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: `/shorts/${post.slug}/` },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.description,
      publishedTime: post.date,
      tags: post.tags,
      url: `/shorts/${post.slug}/`,
    },
  };
}

export default async function ShortPage({ params }: { params: Promise<{ slug: string }> }) {
  const post = await getShortBySlug(decodeSlug((await params).slug));
  if (!post) notFound();

  // רשימה ממוינת מהחדש לישן: "הקודם" = חדש יותר, "הבא" = ישן יותר
  const neighbors = [
    { target: post.newer, label: "הפוסט הקודם", icon: "arrow_forward" as const },
    { target: post.older, label: "הפוסט הבא", icon: "arrow_back" as const },
  ];

  return (
    <div className="lib shorts-post">
      <article className="post-full">
        <Link href="/shorts/" className="lib-btn lib-btn--text shorts-back">
          <Icon name="arrow_forward" size={20} />
          חזרה לקצרים
        </Link>

        <header className="post-full__header">
          <h1>{post.title}</h1>
          <HebrewDate date={post.date} />

          {post.tags.length > 0 && (
            <div className="post-full__tags">
              {post.tags.map((tag) => (
                <span className="tag" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
          )}

          {post.pdfLink && (
            <div className="post-pdf-link">
              להורדה וצפייה בפורמט PDF{" "}
              <a target="_blank" rel="noopener" href={post.pdfLink}>
                לחץ כאן
              </a>
            </div>
          )}
        </header>

        {post.imgSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="shorts-post__img" src={resolveImageSrc(post.imgSrc)} alt="" />
        )}

        <div className="post-full__body prose post-content-font" dangerouslySetInnerHTML={{ __html: post.html }} />

        {(post.newer || post.older) && (
          <nav className="lib-pager" aria-label="פוסטים נוספים">
            {neighbors.map(({ target, label, icon }) =>
              target ? (
                <Link key={label} className="lib-btn lib-btn--outlined" href={`/shorts/${target.slug}/`}>
                  {icon === "arrow_forward" && <Icon name={icon} size={20} />}
                  <span className="lib-pager__text">
                    <small>{label}</small>
                    {target.title}
                  </span>
                  {icon === "arrow_back" && <Icon name={icon} size={20} />}
                </Link>
              ) : (
                <span key={label} />
              )
            )}
          </nav>
        )}
      </article>
    </div>
  );
}
