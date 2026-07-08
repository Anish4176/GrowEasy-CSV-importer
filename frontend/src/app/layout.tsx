import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GrowEasy CRM Importer",
  description: "AI-powered CSV import for the GrowEasy CRM",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-body bg-canvas text-ink dark:bg-canvasDark dark:text-inkDark min-h-screen">
        {children}
      </body>
    </html>
  );
}
