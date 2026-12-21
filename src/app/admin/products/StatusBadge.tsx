import { PRODUCT_STATUSES, type ProductStatus } from "@/lib/product-status";

const tone: Record<ProductStatus, string> = {
  "on-sale": "good",
  "coming-soon": "brand",
  hidden: "",
  submission: "warn",
};

export default function StatusBadge({ status }: { status: ProductStatus }) {
  return <span className={`am-pill shrink-0 ${tone[status]}`}>{PRODUCT_STATUSES[status]}</span>;
}
