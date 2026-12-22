import type { Book } from "@/lib/db";
import { productGstRate } from "@/lib/gst";
import { isSaleable } from "@/lib/catalogue";
import { currentPrice } from "@/lib/money";
import { isBundle } from "@/lib/bundles";

export type ReadingBook = Book;

export function visibleBook(book: Book) {
  return book.active && (!book.third_party || isSaleable(book));
}

export type PublicBook = Pick<ReadingBook,
  "slug" | "title" | "subtitle" | "description" | "authorship" | "cover" |
  "price_inr" | "file_format" | "pages" | "year" | "subject" | "language" | "edition" | "author_slug" | "isbn"
> & { highlights: string[]; saleable: boolean; saveable: boolean; category_slug: string | null; release_date: string | null;
  price: number; regular: number; onSale: boolean; saving: number; comingSoon: boolean; hidePrice: boolean; trending: boolean;
  /** A pack of add-ons sold as one product; counted apart from single add-ons in listings. */
  bundle: boolean;
  /** This product's own GST %, or null for the store rate. */
  gstRate: number | null;
  /** Badges of live offers on this book, filled by the store loaders; [] when none. */
  offers: string[] };

const day = (value: unknown) => value == null ? null : value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);

// Only public bibliographic and price fields cross the client boundary, never file URLs.
// Coming soon: shown in the store but not on sale yet (no price, no file, or not released). A product that can be bought
// is never Coming soon, whatever its launch date says. Hide a product with Remove from store to keep it out entirely.
export function publicBook(book: ReadingBook, now: Date = new Date()): PublicBook {
  const { slug, title, subtitle, description, authorship, cover, price_inr,
    file_format, pages, year, subject, language, edition, author_slug, isbn } = book;
  const release = day(book.release_date);
  return { slug, title, subtitle, description, authorship, cover, price_inr,
    file_format, pages, year, subject: subject || book.facts?.Subject || null,
    language: language || book.facts?.Language || null, edition: edition || book.facts?.Edition || null, author_slug, isbn,
    highlights: Array.isArray(book.highlights) ? book.highlights : [],
    saleable: isSaleable(book), saveable: visibleBook(book),
    category_slug: book.category_slug ?? null, release_date: release,
    // A product set to hide its price until it is on sale sends no price to the storefront at all.
    ...(!isSaleable(book) && book.facts?._hide_price === "true" ? { price: 0, regular: 0, onSale: false, saving: 0, price_inr: 0 } : currentPrice(book, now)), comingSoon: !isSaleable(book) && !isBundle(book), hidePrice: !isSaleable(book) && book.facts?._hide_price === "true", trending: book.facts?._trending === "true", bundle: isBundle(book), gstRate: productGstRate(book.facts), offers: [] };
}
