import {
  LayoutDashboard,
  Users,
  Calendar,
  CreditCard,
  ClipboardCheck,
  Megaphone,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type ClubRole = "OWNER" | "ADMIN" | "COACH" | "MEMBER";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  roles: ClubRole[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    title: "Dashboard",
    href: "", // Will be prefixed with /club/[slug]
    icon: LayoutDashboard,
    roles: ["OWNER", "ADMIN", "COACH", "MEMBER"],
  },
  {
    title: "Members",
    href: "/members",
    icon: Users,
    roles: ["OWNER", "ADMIN", "COACH"],
  },
  {
    title: "Events & Courses",
    href: "/events",
    icon: Calendar,
    roles: ["OWNER", "ADMIN", "COACH", "MEMBER"],
  },
  {
    title: "Billing",
    href: "/billing",
    icon: CreditCard,
    roles: ["OWNER", "ADMIN", "MEMBER"],
  },
  {
    title: "Attendance",
    href: "/attendance",
    icon: ClipboardCheck,
    roles: ["OWNER", "ADMIN", "COACH"],
  },
  {
    title: "Announcements",
    href: "/announcements",
    icon: Megaphone,
    roles: ["OWNER", "ADMIN", "COACH", "MEMBER"],
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    roles: ["OWNER", "ADMIN"],
  },
];

export function filterNavByRole(items: NavItem[], role: ClubRole): NavItem[] {
  return items.filter((item) => item.roles.includes(role));
}
