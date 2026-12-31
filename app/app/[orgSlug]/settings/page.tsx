import { redirect } from "next/navigation";

export default async function Page({ params }: PageProps<"/app/[orgSlug]/settings">) {
  redirect(`/app/${(await params).orgSlug}/settings/general`);
}
