"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, Home, Plus } from "lucide-react";
import { AccountButtons } from "./account";

export function Navigation() {
  const path = usePathname();
  return (
    <div className="navlinks">
      <div className="navPages">
        <Link
          href="/"
          className="textlink"
          aria-current={path === "/" ? "page" : undefined}
        >
          <Home size={17} aria-hidden="true" /> Home
        </Link>
        <Link
          href="/history"
          className="textlink"
          aria-current={path === "/history" ? "page" : undefined}
        >
          <History size={17} aria-hidden="true" /> History
        </Link>
        <Link
          href="/analyze"
          className="button secondary small"
          aria-current={path === "/analyze" ? "page" : undefined}
        >
          <Plus size={16} aria-hidden="true" /> New brief
        </Link>
      </div>
      <AccountButtons />
    </div>
  );
}
