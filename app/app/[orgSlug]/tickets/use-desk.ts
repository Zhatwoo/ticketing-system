import { api } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { isStaff } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";

/** Everything a ticket can be filed under. */
export function useDesk() {
  const { slug, org } = useWorkspace();
  const hasCustomFields = org.features.includes("custom_fields");
  return useQuery(`desk:${slug}:${hasCustomFields}`, async () => {
    const [members, teams, categories, tags, customFields] = await Promise.all([
      api.members.list(slug),
      api.teams.list(slug),
      api.categories.list(slug),
      api.tags.list(slug),
      hasCustomFields ? api.customFields.list(slug) : [],
    ]);
    return { members, staff: members.filter((m) => m.isActive && isStaff(m.role)), teams, categories, tags, customFields };
  });
}
export type Desk = NonNullable<ReturnType<typeof useDesk>["data"]>;
