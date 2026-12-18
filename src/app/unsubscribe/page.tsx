import { Unsubscribe } from "./Unsubscribe";
export const metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return (
    <div className="shell">
      <section className="mailing-block">
        <h1 className="page-title">Email preferences</h1>
        <Unsubscribe token={(await searchParams).token} />
      </section>
    </div>
  );
}
