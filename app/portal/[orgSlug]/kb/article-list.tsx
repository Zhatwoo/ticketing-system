import Link from "next/link";
import type { Article } from "@/lib/api";

export function ArticleList({ slug, articles }: { slug: string; articles: Article[] }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {articles.map((a) => (
        <li key={a.id}>
          <Link href={`/portal/${slug}/kb/${a.slug}`} className="block px-4 py-4 -outline-offset-2 hover:bg-mist sm:px-5">
            <span className="block font-semibold break-words text-teal">{a.title}</span>
            <span className="mt-0.5 line-clamp-2 text-base break-words text-muted">{a.body}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
