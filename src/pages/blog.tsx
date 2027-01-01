import { Link, useParams } from "react-router-dom";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";
import { blogMeta, blogPostBySlug, blogPosts, type BlogPost } from "../../shared/blog";

function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export function BlogIndexPage() {
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <p className="text-sm font-medium text-primary">Blog</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">{blogMeta.heading}</h1>
        <p className="max-w-2xl text-muted-foreground">{blogMeta.lead}</p>
      </section>
      <div className="space-y-3">
        {blogPosts.map((post) => (
          <article key={post.slug} className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {formatDate(post.date)} · {post.readMinutes} min read
            </p>
            <h2 className="mt-2 font-heading text-xl font-semibold">
              <Link className="hover:underline" to={`/blog/${post.slug}`}>
                {post.heading}
              </Link>
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">{post.description}</p>
            <Link className="mt-3 inline-block text-sm underline" to={`/blog/${post.slug}`}>
              Read the post
            </Link>
          </article>
        ))}
      </div>
      <SiteFooter />
    </div>
  );
}

function BlogPostView({ post }: { post: BlogPost }) {
  const { user } = useSession();
  return (
    <div className="space-y-6">
      <article className="space-y-4">
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
          <Link className="underline" to="/blog">
            Blog
          </Link>
        </nav>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {formatDate(post.date)} · {post.readMinutes} min read · {post.author}
        </p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{post.heading}</h1>
        <p className="max-w-2xl text-base text-muted-foreground">{post.lead}</p>
        <div className="space-y-6">
          {post.sections.map((section, index) => (
            <section key={section.heading ?? index} className="space-y-3">
              {section.heading ? <h2 className="font-heading text-xl font-semibold">{section.heading}</h2> : null}
              {section.paragraphs.map((paragraph, paragraphIndex) => (
                <p key={paragraphIndex} className="text-sm leading-relaxed text-muted-foreground">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </article>
      <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Run your team on the free plan. Unlimited roster, free RSVP, no ads.</p>
        <Button nativeButton={false} render={<Link to={user ? "/teams/new" : "/sign-up"} />}>
          Create free team
        </Button>
      </section>
      <SiteFooter />
    </div>
  );
}

export function BlogPostPage() {
  const { slug } = useParams();
  const post = slug ? blogPostBySlug(slug) : undefined;
  if (!post) {
    return (
      <div className="space-y-3">
        <h1 className="font-heading text-2xl font-semibold">Post not found</h1>
        <p className="text-sm text-muted-foreground">That blog post is not available.</p>
        <Link className="underline" to="/blog">
          Back to the blog
        </Link>
      </div>
    );
  }
  return <BlogPostView post={post} />;
}
