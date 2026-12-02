"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Megaphone, Settings } from "lucide-react";

const NAV_ITEMS = [
  {
    label: "Campaigns",
    href: "/",
    icon: Megaphone,
    match: (pathname: string) =>
      pathname === "/" || pathname.startsWith("/campaigns"),
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    match: (pathname: string) => pathname.startsWith("/settings"),
  },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-56 shrink-0 border-r border-slate-200 bg-white flex flex-col min-h-screen">
      <div className="px-5 py-5 border-b border-slate-100">
        <Link
          href="/"
          className="text-xl font-bold tracking-tight text-slate-900 hover:opacity-80 transition-opacity"
        >
          roister
        </Link>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon
                className={`w-4 h-4 ${
                  active ? "text-blue-600" : "text-slate-400"
                }`}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
