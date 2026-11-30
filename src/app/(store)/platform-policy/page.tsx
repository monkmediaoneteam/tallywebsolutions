import { Legal } from "@/components/legal";

export const metadata = { title: "Platform Policy" };

// Written on behalf of TallySync. It states the platform's role up front so later seller, listing and liability rules apply without surprise.
export default function Page() {
  return (
    <Legal title="Platform Policy" updated="27 November 2026">
      <p><strong>What TallySync is.</strong> TallySync is a selling platform, not a single shop. It gives people and businesses the tools to list,
      sell and deliver their own digital products (such as TDL add-ons for TallyPrime), and gives buyers one place to find and buy them.
      The products shown here are listed by their sellers, which may include TallySync or its affiliates and independent third-party sellers.</p>
      <p><strong>Our role.</strong> TallySync provides the marketplace, checkout, payment collection and file delivery. Unless a product
      page says it is sold by TallySync, the seller is responsible for the product, its description, its price, its updates and
      the support it needs.</p>
      <p><strong>Sellers.</strong> Sellers must own or hold the rights to what they list, describe it accurately, keep it free of malware and
      comply with applicable law. TallySync may review, decline, suspend or remove a listing or a seller account at any time, including where
      a listing is misleading, unsafe, infringes someone else&apos;s rights or breaks these policies.</p>
      <p><strong>Changes and restrictions.</strong> The platform, its categories, fees, payout terms, listing rules and these policies may be
      updated as the platform grows. Restrictions such as product types, content standards, verification requirements and regional
      limits may be introduced or tightened with notice on this site. Continuing to sell or buy after a change means accepting it.</p>
      <p><strong>Buyers.</strong> Buying gives you the licence stated in the Terms of Use and on the product page. Refunds follow the Refund Policy.
      Where a product is delivered as a bundle, you receive one ZIP holding every file in it.</p>
      <p><strong>Payments.</strong> Payments are processed by our payment partners. TallySync may hold, deduct or reverse amounts for
      refunds, chargebacks, fees or policy breaches before paying a seller.</p>
      <p><strong>Liability.</strong> TallySync is an intermediary. To the extent the law allows, it is not liable for a seller&apos;s product,
      for how a product behaves in your software or data, or for losses arising from a seller&apos;s acts. Nothing here limits rights
      you have under Indian consumer law that cannot be excluded.</p>
      <p><strong>Contact.</strong> Questions about this policy can be sent to the address below.</p>
    </Legal>
  );
}
