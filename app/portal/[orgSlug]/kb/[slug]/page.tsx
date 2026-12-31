import type { Metadata } from "next";
import { ArticleView } from "./article-view";

export const metadata: Metadata = { title: "Help article" };

export default function Page() {
  return <ArticleView />;
}
