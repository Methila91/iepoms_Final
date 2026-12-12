// Root layout: the <html> shell around every page.
import Providers from "@/components/Providers";
import "./globals.css";

export const metadata = {
  title: "Image Editing Project & Order Management System",
  description: "Professional image editing, tracked from upload to delivery.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
