import { Link } from "react-router-dom";
import { cn } from "cn";

export function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src="/brand/mark.webp"
      alt=""
      width={36}
      height={36}
      className={cn("size-9 rounded-xl shadow-sm", className)}
    />
  );
}

export function BrandLockup({ to, className }: { to: string; className?: string }) {
  return (
    <Link to={to} className={cn("flex min-w-0 items-center gap-2", className)}>
      <BrandMark className="shrink-0" />
      <span className="truncate font-heading text-lg font-semibold tracking-tight">1stInning</span>
    </Link>
  );
}
