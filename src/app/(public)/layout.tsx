export const dynamic = "force-dynamic";
import * as React from "react";
import Link from "next/link";
import { GalleryVerticalEnd } from "lucide-react";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex h-16 items-center px-4 border-b">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <GalleryVerticalEnd className="size-4" />
          </div>
          <span>Sports Club Platform</span>
        </Link>
      </header>
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}
