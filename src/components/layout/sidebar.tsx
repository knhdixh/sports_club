"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GalleryVerticalEnd } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { NAV_ITEMS, filterNavByRole, type ClubRole } from "@/config/nav-config";

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  clubSlug: string;
  userRole?: ClubRole;
}

export function AppSidebar({ clubSlug, userRole = "MEMBER", ...props }: AppSidebarProps) {
  const pathname = usePathname() ?? "";
  const currentPath = pathname ?? "";
  const navItems = filterNavByRole(NAV_ITEMS, userRole);

  return (
    <Sidebar {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href={`/${clubSlug}`} />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <GalleryVerticalEnd className="size-4" />
              </div>
              <div className="flex flex-col gap-0.5 leading-none">
                <span className="font-semibold">Sports Club</span>
                <span className="text-xs text-muted-foreground">Platform</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const href = `/${clubSlug}${item.href}`;
                const isActive = currentPath === href || (item.href !== "" && currentPath.startsWith(href));

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton render={<Link href={href} />} isActive={isActive}>
                      <item.icon className="size-4" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
