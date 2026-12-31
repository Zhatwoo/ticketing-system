"use client";

import { Account } from "@/components/account";
import { ToLogin } from "@/components/app-frame";
import { Loaded } from "@/components/ui";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/hooks";

/** The account page for people who are not inside a company, such as platform admins. */
export function MyAccount() {
  const me = useQuery("me", api.me.get);
  if (me.error?.statusCode === 401) return <ToLogin />;
  return <Loaded query={me}>{(data) => <Account me={data} />}</Loaded>;
}
