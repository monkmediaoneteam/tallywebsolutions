// Plain words for the event types written to the history, so no admin screen shows a raw code.
const LABELS: Record<string, string> = {
  "admin.order.refunded": "Refunded by admin",
  "payment.captured": "Payment received", "order.paid": "Payment received", "payment.refunded": "Payment refunded", "payment.attempt_failed": "Payment attempt declined",
  "download.failed": "Download failed", "book.released": "Product put on sale",
  "admin.book.created": "Product added", "admin.book.updated": "Product details changed", "admin.book.deleted": "Product deleted", "admin.book.status": "Product status changed",
  "admin.book.archived": "Product hidden", "admin.book.restored": "Product shown again", "admin.book.put_on_sale": "Product put on sale", "admin.book.price": "Product price changed",
  "admin.book.pricing": "Product price changed", "admin.book.file_uploaded": "Product file added", "admin.book.cover_uploaded": "Product image added", "admin.book.cover_linked": "Product image linked",
  "admin.category.saved": "Category saved", "admin.category.deleted": "Category deleted",
  "admin.offer.saved": "Offer saved", "admin.offer.duplicated": "Offer copied", "admin.offer.setup": "Offers turned on", "admin.offer.active": "Offer live", "admin.offer.paused": "Offer paused",
  "admin.offer.archived": "Offer archived", "admin.offer.deleted": "Offer deleted",
  "admin.delivery.reconcile": "Payment checked with Razorpay", "admin.delivery.snapshot.restored": "Missing file added to the order", "admin.email.reviewed": "Download email retried",
  "admin.order.email_resent": "Download email sent again", "admin.order.email_changed": "Customer email changed", "admin.order.downloads_reset": "Downloads reset",
  "admin.demo.loaded": "Demo products added", "admin.demo.removed": "Demo products removed", "admin.seo.saved": "SEO saved", "admin.seo.reset": "SEO reset", "admin.storage.swept": "Unused files deleted",
};
export function eventLabel(type: string): string {
  if (LABELS[type]) return LABELS[type];
  const words = type.replace(/^admin\./, "").replace(/\bbook\b/g, "product").replace(/[._]/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
