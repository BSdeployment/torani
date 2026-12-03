"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import HebrewDate from "@/components/HebrewDate";
import Icon from "@/components/library/Icon";
import { normalizeWithMap } from "@/lib/library/search";
import { resolveImageSrc } from "@/lib/shorts-utils";
import type { ShortMeta } from "@/lib/shorts";

type Mode = "text" | "tag";

const STORAGE_KEY = "shorts-filters-v1";
const PAGE_SIZE = 12; // 4 שורות של 3 כרטיסים
const TOP_TAGS = 12; // כמה תגיות מוצגות לפני "עוד תגיות"

/** נירמול לחיפוש: בלי ניקוד, אותיות סופיות וגרשיים */
const norm = (s: string) => normalizeWithMap(s).norm.trim();

/**
 * עמוד "קצרים": כותרת, חיפוש (כותרת+תיאור / תגית), סינון לפי תגיות וגריד כרטיסים.
 * המסננים נשמרים ב-sessionStorage, כך ש"חזרה" מפוסט מחזירה לאותו סינון.
 */
export default function ShortsBrowser({ shorts, title, intro }: { shorts: ShortMeta[]; title: string; intro: string }) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<Mode>("text");
  const [selected, setSelected] = useState<string[]>([]);
  const [showAllTags, setShowAllTags] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [restored, setRestored] = useState(false);

  /* תגיות לפי שכיחות */
  const tagList = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of shorts) for (const t of s.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    return Array.from(counts, ([name, count]) => ({ name, count })).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, "he")
    );
  }, [shorts]);

  /* שחזור מסננים אחרי חזרה מפוסט */
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { query?: unknown; mode?: unknown; tags?: unknown };
        if (typeof saved.query === "string") setQuery(saved.query);
        if (saved.mode === "text" || saved.mode === "tag") setMode(saved.mode);
        if (Array.isArray(saved.tags)) {
          const known = new Set(tagList.map((t) => t.name));
          setSelected(saved.tags.filter((t): t is string => typeof t === "string" && known.has(t)));
        }
      }
    } catch {
      /* sessionStorage לא זמין – ממשיכים בלי שמירה */
    }
    setRestored(true);
  }, [tagList]);

  useEffect(() => {
    if (!restored) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ query, mode, tags: selected }));
    } catch {
      /* ignore */
    }
  }, [restored, query, mode, selected]);

  useEffect(() => setLimit(PAGE_SIZE), [query, mode, selected]);

  /* סינון */
  const prepared = useMemo(
    () => shorts.map((short) => ({ short, text: norm(`${short.title} ${short.description}`), tags: norm(short.tags.join(" ")) })),
    [shorts]
  );
  const terms = useMemo(() => {
    const n = norm(query);
    return n ? Array.from(new Set(n.split(" "))) : [];
  }, [query]);

  const filtered = useMemo(
    () =>
      prepared
        .filter(({ short, text, tags }) => {
          if (selected.length > 0 && !selected.some((t) => short.tags.includes(t))) return false; // אחת לפחות מהתגיות שנבחרו // כל התגיות שנבחרו
          const haystack = mode === "text" ? text : tags;
          return terms.every((term) => haystack.includes(term));
        })
        .map((p) => p.short),
    [prepared, selected, mode, terms]
  );

  const hasFilters = query.trim() !== "" || selected.length > 0;
  const visibleTags = showAllTags ? tagList : tagList.filter((t, i) => i < TOP_TAGS || selected.includes(t.name));
  const hiddenTagCount = tagList.length - visibleTags.length;

  const toggleTag = (name: string) =>
    setSelected((cur) => (cur.includes(name) ? cur.filter((t) => t !== name) : [...cur, name]));
  const clearAll = () => {
    setQuery("");
    setSelected([]);
  };

  return (
    <div className="lib shorts">
      <header className="lib-hero">
        <h1>{title}</h1>
        <p>{intro}</p>
      </header>

      {shorts.length === 0 ? (
        <div className="lib-empty">
          <p>עדיין אין פוסטים קצרים.</p>
        </div>
      ) : (
        <>
          <section className="lib-card shorts-filters" aria-label="חיפוש וסינון">
            <div className="shorts-search">
              <label className="lib-field">
                <Icon name="search" className="lib-field__icon" />
                <input
                  type="text"
                  className="lib-field__input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={mode === "text" ? "חיפוש בכותרת ובתיאור…" : "חיפוש לפי תגית…"}
                  aria-label="חיפוש"
                  enterKeyHint="search"
                  autoComplete="off"
                />
                {query && (
                  <button type="button" className="lib-icon-btn" aria-label="ניקוי החיפוש" onClick={() => setQuery("")}>
                    <Icon name="close" size={20} />
                  </button>
                )}
              </label>

              <div className="shorts-seg" role="radiogroup" aria-label="אפשרות חיפוש">
                {(
                  [
                    ["text", "כותרת ותיאור"],
                    ["tag", "תגית"],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className={`shorts-seg__item${mode === value ? " is-checked" : ""}`}>
                    <input type="radio" name="shorts-mode" checked={mode === value} onChange={() => setMode(value)} />
                    {mode === value && <Icon name="check" size={18} />}
                    {label}
                  </label>
                ))}
              </div>
            </div>

            {tagList.length > 0 && (
              <div>
                <p className="shorts-filters__label">סינון לפי תגית</p>
                <div className="shorts-tags">
                  {visibleTags.map(({ name, count }) => {
                    const on = selected.includes(name);
                    return (
                      <button
                        type="button"
                        key={name}
                        className={`shorts-tag${on ? " is-checked" : ""}`}
                        aria-pressed={on}
                        onClick={() => toggleTag(name)}
                      >
                        {on && <Icon name="check" size={18} />}
                        {name}
                        <span className="shorts-tag__count">{count}</span>
                      </button>
                    );
                  })}
                  {(hiddenTagCount > 0 || (showAllTags && tagList.length > TOP_TAGS)) && (
                    <button type="button" className="lib-btn lib-btn--text" onClick={() => setShowAllTags((v) => !v)}>
                      {showAllTags ? "פחות תגיות" : `עוד תגיות (${hiddenTagCount})`}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="shorts-filters__foot">
              <p className="shorts-filters__count" aria-live="polite">
                {hasFilters ? `מוצגים ${filtered.length} מתוך ${shorts.length} פוסטים` : `${shorts.length} פוסטים`}
              </p>
              <button type="button" className="lib-btn lib-btn--tonal" onClick={clearAll} disabled={!hasFilters}>
                בטל את כל הסינונים
              </button>
            </div>
          </section>

          {filtered.length === 0 ? (
            <div className="lib-empty">
              <p>לא נמצאו פוסטים שמתאימים לחיפוש או לסינון.</p>
              <button type="button" className="lib-btn lib-btn--tonal" onClick={clearAll}>
                בטל את כל הסינונים
              </button>
            </div>
          ) : (
            <>
              <ul className="shorts-grid">
                {filtered.slice(0, limit).map((short) => (
                  <ShortCard key={short.slug} short={short} />
                ))}
              </ul>
              {filtered.length > limit && (
                <div className="lib-more">
                  <button type="button" className="lib-btn lib-btn--tonal" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                    הצגת עוד פוסטים ({filtered.length - limit})
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function ShortCard({ short }: { short: ShortMeta }) {
  return (
    <li className="shorts-card">
      {short.imgSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="shorts-card__img"
          src={resolveImageSrc(short.imgSrc)}
          alt=""
          loading="lazy"
          onError={(e) => (e.currentTarget.style.display = "none")}
        />
      )}
      <div className="shorts-card__body">
        <h2 className="shorts-card__title">
          <Link href={`/shorts/${short.slug}/`} className="shorts-card__link">
            {short.title}
          </Link>
        </h2>
        <HebrewDate date={short.date} />
        <p className="shorts-card__excerpt">{short.description}</p>
        {short.tags.length > 0 && (
          <div className="shorts-card__tags">
            {short.tags.slice(0, 4).map((tag) => (
              <span className="tag" key={tag}>
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}
