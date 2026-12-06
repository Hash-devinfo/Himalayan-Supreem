import {
  Banknote,
  Bell,
  Boxes,
  ChartLine,
  FileText,
  FileBadge,
  FolderTree,
  History,
  House,
  LayoutDashboard,
  Package,
  PackageCheck,
  Settings,
  ShoppingBag,
  Star,
  TicketPercent,
  Truck,
  Undo2,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface AdminNavItem {
  label: string;
  path: string; // relative to /admin ('' = dashboard)
  icon: LucideIcon;
  description: string;
}

export interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        label: "Dashboard",
        path: "",
        icon: LayoutDashboard,
        description: "Your store at a glance",
      },
    ],
  },
  {
    label: "Sales",
    items: [
      {
        label: "Orders",
        path: "orders",
        icon: ShoppingBag,
        description: "Confirm, pack, ship and track orders",
      },
      {
        label: "Customers",
        path: "customers",
        icon: Users,
        description: "Order history, risk and blocked numbers",
      },
      {
        label: "Refunds",
        path: "refunds",
        icon: Undo2,
        description: "Refunds for damaged or incorrect products",
      },
      {
        label: "COD to collect",
        path: "cod",
        icon: Banknote,
        description: "Delivered COD orders the courier has not paid yet",
      },
      {
        label: "Reviews",
        path: "reviews",
        icon: Star,
        description: "Publish, hide or remove customer reviews",
      },
      {
        label: "Promotions",
        path: "promotions",
        icon: TicketPercent,
        description: "Discount codes and sales",
      },
    ],
  },
  {
    label: "Catalog",
    items: [
      {
        label: "Products",
        path: "products",
        icon: Package,
        description: "Products, variants, prices and photos",
      },
      {
        label: "Categories",
        path: "categories",
        icon: FolderTree,
        description: "Organise products into categories",
      },
      {
        label: "Inventory",
        path: "inventory",
        icon: Boxes,
        description: "Batches, expiry dates and stock movements",
      },
      {
        label: "Certificates",
        path: "certificates",
        icon: FileBadge,
        description: "Lab reports and certificates shown on products",
      },
    ],
  },
  {
    label: "Insights",
    items: [
      {
        label: "Reports",
        path: "reports",
        icon: ChartLine,
        description: "Sales, profit, stock, delivery and analytics",
      },
      {
        label: "Activity log",
        path: "audit",
        icon: History,
        description: "Who changed what, and when",
      },
    ],
  },
  {
    label: "Store",
    items: [
      {
        label: "Home page",
        path: "storefront",
        icon: House,
        description:
          "Banner, trust strip, story, questions and featured products",
      },
      {
        label: "Delivery",
        path: "delivery",
        icon: Truck,
        description: "Zones, cities and delivery charges",
      },
      {
        label: "PostEx",
        path: "postex",
        icon: PackageCheck,
        description: "PostEx bookings, tracking and COD payments",
      },
      {
        label: "Notifications",
        path: "notifications",
        icon: Bell,
        description: "Message templates and sending log",
      },
      {
        label: "Policy pages",
        path: "pages",
        icon: FileText,
        description: "Refund, privacy, delivery and terms pages",
      },
      {
        label: "Settings",
        path: "settings",
        icon: Settings,
        description: "Store details and business rules",
      },
    ],
  },
];

export const ADMIN_NAV_ITEMS = ADMIN_NAV.flatMap((group) => group.items);

export const adminHref = (path: string) => (path ? `/admin/${path}` : "/admin");

// Finds the section for a URL, e.g. /admin/orders/123 -> Orders
export function findNavItem(pathname: string): AdminNavItem | undefined {
  const section = pathname.replace(/^\/admin\/?/, "").split("/")[0] ?? "";
  return ADMIN_NAV_ITEMS.find((item) => item.path === section);
}
