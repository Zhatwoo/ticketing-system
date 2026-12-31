import { SettingsFrame } from "@/components/settings-nav";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SettingsFrame>{children}</SettingsFrame>;
}
