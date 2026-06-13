import { Link, type LinkProps } from "@tanstack/react-router";
import { StoreHeader } from "./StoreHeader";
import { StoreFooter } from "./StoreFooter";

export function ComingSoon({
  eyebrow,
  title,
  description,
  back,
}: {
  eyebrow: string;
  title: string;
  description: string;
  back?: { to: LinkProps["to"]; label: string };
}) {
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <StoreHeader />
      <main className="flex-1 mx-auto max-w-3xl px-6 py-32 text-center">
        <span className="eyebrow text-accent">{eyebrow}</span>
        <h1 className="mt-4 text-4xl md:text-5xl font-semibold tracking-tighter">{title}</h1>
        <p className="mt-6 text-muted-foreground">{description}</p>
        <div className="mt-10 flex justify-center gap-3">
          <Link
            to="/"
            className="rounded-full border border-hairline px-6 py-3 text-[13px] font-medium hover:bg-secondary transition-colors"
          >
            Back to home
          </Link>
          {back && (
            <Link
              to={back.to as never}
              className="rounded-full bg-foreground px-6 py-3 text-[13px] font-medium text-canvas hover:bg-foreground/90 transition-colors"
            >
              {back.label}
            </Link>
          )}
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
