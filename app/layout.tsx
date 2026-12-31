import type { Metadata } from "next";
import Link from "next/link";
import { FileCheck2 } from "lucide-react";
import "./globals.css";
import { Navigation } from "./navigation";
import { AccountProvider } from "./account";

export const metadata: Metadata = {
  title: "BriefReady — Project briefs",
  description:
    "Review a client request, check the evidence and edit your project brief.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AccountProvider>
          <header>
            <nav className="wrap">
              <Link href="/" className="logo" aria-label="BriefReady home">
                <span className="brand">
                  <FileCheck2 size={22} />
                </span>
                <span>
                  Brief<span className="purple">Ready</span>
                </span>
              </Link>
              <Navigation />
            </nav>
          </header>
          {children}
        </AccountProvider>
      </body>
    </html>
  );
}
