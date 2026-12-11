import Link from "next/link";
import { isPinnedComingSoon, type PublicBook } from "./book-data";
import AddToCart from "./AddToCart";
import GstPriceNote from "./GstPriceNote";
import Price from "./Price";
import QuickView from "./QuickView";
import WishlistButton from "./WishlistButton";
import ProductTile from "./ProductTile";
import Morph, { morphName } from "./motion/Morph";
import { isStoreOwned } from "@/lib/store";

const href = (book: PublicBook) => `/products/${encodeURIComponent(book.slug)}`;

export default function BookCard({ book, enabled, morph = true }: { book: PublicBook; index?: number; enabled: boolean; morph?: boolean }) {
  const cover = <ProductTile src={book.cover} title={book.title} sizes="(max-width: 640px) 46vw, 260px" />;
  const off = book.onSale && book.regular > 0 ? Math.round((book.saving / book.regular) * 100) : 0;
  const soon = isPinnedComingSoon(book.title, book.slug);
  return <article className="book-card surface surface-hover surface-lit" data-book-card>
    <div className="card-plate plate">
      <Link href={href(book)} className="card-cover" aria-label={`View ${book.title}`} tabIndex={-1}>{morph ? <Morph name={morphName(book.slug)}>{cover}</Morph> : cover}</Link>
      {book.offers?.[0] ? <span className="pill card-flag offer">{book.offers[0]}</span> : off > 0 && <span className="pill card-flag offer">{off}% off</span>}
      <WishlistButton slug={book.slug} title={book.title} />
      <QuickView book={book} enabled={enabled} />
    </div>
    <div className="card-body">
      <p className="eyebrow card-meta">{book.file_format || "Digital download"}</p>
      <h3 className="card-title"><Link href={href(book)}>{book.title}</Link></h3>
      {book.authorship && !isStoreOwned(book.authorship) && <p className="card-author">{book.authorship}</p>}
      <div className="card-foot"><div><Price book={{ ...book, comingSoon: soon }} />{!soon && book.saleable && book.price > 0 && <GstPriceNote price={book.price} />}</div><AddToCart slug={book.slug} title={book.title} enabled={enabled} saleable={book.saleable} saveable={book.saveable} comingSoon={soon} /></div>
    </div>
  </article>;
}
