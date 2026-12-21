// Every screen in the admin menu. `finds` holds other words an admin may search for.
export type AdminSection = "overview" | "analytics" | "orders" | "customers" | "books" | "offers" | "categories" | "gst" | "authors" | "collections" | "banners" | "seo" | "modules" | "homepage" | "theme" | "reviews" | "delivery" | "storage" | "search";

export const ADMIN_SCREENS: { key: AdminSection; label: string; href: string; group: "Store" | "Content" | "Platform"; finds: string }[] = [
  { key: "overview", label: "Dashboard", href: "/admin", group: "Store", finds: "home sales today checkout" },
  { key: "analytics", label: "Analytics", href: "/admin/analytics", group: "Store", finds: "reports revenue conversion charts" },
  { key: "orders", label: "Orders", href: "/admin/orders", group: "Store", finds: "payments refund invoice export csv" },
  { key: "customers", label: "Customers", href: "/admin/customers", group: "Store", finds: "buyers phone email" },
  { key: "books", label: "Products", href: "/admin/products", group: "Store", finds: "add-ons price file coming soon" },
  { key: "offers", label: "Offers", href: "/admin/offers", group: "Store", finds: "coupon code discount sale" },
  { key: "categories", label: "Categories", href: "/admin/categories", group: "Store", finds: "menu" },
  { key: "gst", label: "GST settings", href: "/admin/gst", group: "Store", finds: "tax gstin cgst sgst igst" },
  { key: "collections", label: "Bundles", href: "/admin/platform/collections", group: "Content", finds: "pack" },
  { key: "banners", label: "Banners", href: "/admin/banners", group: "Content", finds: "hero slider image" },
  { key: "seo", label: "SEO", href: "/admin/seo", group: "Content", finds: "google title description sitemap" },
  { key: "homepage", label: "Homepage sections", href: "/admin/homepage", group: "Content", finds: "coming soon new arrivals bestsellers layout" },
  { key: "theme", label: "Theme", href: "/admin/theme", group: "Content", finds: "colours width buttons" },
  { key: "modules", label: "Advanced content", href: "/admin/platform/modules", group: "Content", finds: "announcement promo text" },
  { key: "delivery", label: "Delivery problems", href: "/admin/platform/delivery", group: "Platform", finds: "email failed not delivered recovery" },
  { key: "storage", label: "Storage", href: "/admin/storage", group: "Platform", finds: "files images blob clean up" },
];
