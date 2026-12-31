import type { Metadata } from "next";
import { ArticleSearch } from "./article-search";

export const metadata: Metadata = { title: "Help articles" };

export default function Page() {
  return <ArticleSearch />;
}
