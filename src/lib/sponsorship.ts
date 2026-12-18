// Prices in USD. Both the public preview and the stored inquiry use this catalog.
export const packages = [
  { id: "featured", name: "Featured", price: 250, top: false, afterLead: true },
  { id: "title", name: "Title sponsor", price: 500, top: true, afterLead: false },
  { id: "exclusive", name: "Exclusive", price: 900, top: true, afterLead: true },
] as const;

export type SponsorPackage = (typeof packages)[number];
export type Run = "single" | "four";
export const seriesDiscount = 10;

export function rate(plan: SponsorPackage, run: Run) {
  return run === "four" ? Math.round((plan.price * 4 * (100 - seriesDiscount)) / 100) : plan.price;
}
export function dollars(price: number) {
  return "$" + price.toLocaleString("en-US");
}
export function quote(plan: SponsorPackage, run: Run) {
  return [
    plan.name,
    run === "four" ? "Four Fridays" : "One Friday",
    dollars(rate(plan, run)) + " USD",
  ].join(" · ");
}
