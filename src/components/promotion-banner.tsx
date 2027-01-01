import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export function PromotionBanner() {
  const [promotion, setPromotion] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void api<{ promotion: { title: string; body: string } | null }>("/api/site/promotion")
      .then((data) => {
        if (!cancelled) setPromotion(data.promotion);
      })
      .catch(() => {
        if (!cancelled) setPromotion(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!promotion) return null;
  return (
    <section className="rounded-xl border bg-card px-4 py-3">
      <p className="font-medium">{promotion.title}</p>
      {promotion.body ? <p className="mt-1 text-sm text-muted-foreground">{promotion.body}</p> : null}
    </section>
  );
}
