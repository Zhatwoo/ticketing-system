"use client";

import { usePathname } from "next/navigation";
import { useContext } from "react";
import { pageHelp, type Viewer } from "@/lib/help";
import { PortalContext, WorkspaceContext } from "@/lib/workspace";
import { Icon } from "./ui";

/** A thin strip like the subscription banner. `className` lines its text up with the page below. */
export function PageHelp({ className = "px-4 sm:px-6 lg:px-8" }: { className?: string }) {
  const pathname = usePathname();
  const workspace = useContext(WorkspaceContext);
  const portal = useContext(PortalContext);
  const viewer: Viewer = workspace ? workspace.org.role : portal ? (portal.role ?? "visitor") : "platform";
  const text = pageHelp(pathname, viewer);
  if (!text) return null;
  return (
    <div className="border-b border-line bg-surface text-teal-deep">
      <p className={`flex items-start gap-2.5 py-2.5 ${className}`}>
        <Icon name="info" className="mt-0.5 size-5" />
        {text}
      </p>
    </div>
  );
}
