"use client";

import * as React from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "./sidebar";
import { Header } from "./header";

interface ClubLayoutProps {
  children: React.ReactNode;
  clubSlug: string;
}

export function ClubLayout({ children, clubSlug }: ClubLayoutProps) {
  return (
    <SidebarProvider>
      <AppSidebar clubSlug={clubSlug} />
      <SidebarInset>
        <Header clubSlug={clubSlug} />
        <main className="flex flex-1 flex-col gap-4 p-4 pt-0">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
