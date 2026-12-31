"use client";

import { createContext, useContext } from "react";
import type { Me, Organization, PublicOrganization, Role } from "./api";

type Workspace = { slug: string; org: Organization; me: Me };
export const WorkspaceContext = createContext<Workspace | null>(null);
/** The signed-in staff member and their company, on every page under /app/[orgSlug]. */
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace only works under /app/[orgSlug]");
  return value;
}

type Portal = { slug: string; org: PublicOrganization; me: Me | null; role: Role | null };
export const PortalContext = createContext<Portal | null>(null);
/** The company, and the visitor when signed in, on every page under /portal/[orgSlug]. */
export function usePortal() {
  const value = useContext(PortalContext);
  if (!value) throw new Error("usePortal only works under /portal/[orgSlug]");
  return value;
}
