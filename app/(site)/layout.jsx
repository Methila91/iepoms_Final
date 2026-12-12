// Public pages: company header + footer.
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";

export default function SiteLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
