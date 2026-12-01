import { Legal, ENTITY } from "@/components/legal";
import { STORE } from "@/lib/store";
import { seoMetadata, SeoHead } from "@/lib/seo-meta";
export const dynamic = "force-dynamic";
export async function generateMetadata() { return seoMetadata("/terms"); }

export default function Page() {
  return (
    <Legal title="Terms of Use">
      <SeoHead path="/terms" />
      <p>These terms govern the purchase of digital add-ons through {STORE.name}, a selling platform run by TallySync (formerly TallyWebSolutions and TallySync). {STORE.name} is not a single shop: products are listed by their sellers. Read the <a href="/platform-policy" className="underline">Platform Policy</a> for how the platform and its sellers work.</p>
      <p><strong>Your licence.</strong> Buying an add-on grants you a personal,
      non-transferable licence to use it in your own TallyPrime. You may keep copies for your own use.
      You may not redistribute, resell, upload or publish the file.</p>
      <p><strong>Your copy is identifiable.</strong> Each file is associated with
      the purchasing email address.</p>
      <p><strong>Pricing.</strong> All prices are in Indian Rupees. We may change
      prices at any time; the price shown at checkout is the price you pay.</p>
      <p><strong>Availability.</strong> We aim to keep downloads available
      continuously but do not guarantee uninterrupted access.{ENTITY.email && <> If you cannot reach
      your file, write to {ENTITY.email} and we will resolve it.</>}</p>
      <p><strong>Governing law.</strong> These terms are governed by the laws of
      India.</p>
    </Legal>
  );
}
