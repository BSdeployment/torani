import type { Metadata } from "next";
import ShortsBrowser from "@/components/shorts/ShortsBrowser";
import { getAllShorts } from "@/lib/shorts";

export const metadata: Metadata = {
  title: "קצרים",
  description: "פוסטים קצרים ומעניינים: רעיונות, הארות ותובנות",
  alternates: { canonical: "/shorts/" },
};

// ✏️ אפשר לערוך את הניסוח כאן
const TITLE = "קצרים";
const INTRO = "מאמרים קצרים וממוקדים, מסרים חשובים לחיים, עם דוגמאות מחקרים ורעיונות חדשים";

export default function ShortsPage() {
  return <ShortsBrowser shorts={getAllShorts()} title={TITLE} intro={INTRO} />;
}
