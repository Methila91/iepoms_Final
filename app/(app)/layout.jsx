// Every signed-in page is wrapped in the AppShell (sign-in check, role check, menus, bell, Live light).
import AppShell from "@/components/AppShell";

export default function AppLayout({ children }) {
  return <AppShell>{children}</AppShell>;
}
