import { NewsletterCard } from "@/components/publication/Newsletter";
import { Archive } from "@/components/publication/Archive";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Archive",
  description: "Browse the engineering blog and open-source writing of Open Dev Society.",
};
import { published } from "@/lib/press/editorial";
export default async function Blog() {
  const { editions, posts } = await published();
  return (
    <div className="shell archive-page">
      <Archive editions={editions} posts={posts} />
      <NewsletterCard />
    </div>
  );
}
