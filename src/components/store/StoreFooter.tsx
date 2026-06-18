import { Link } from "@tanstack/react-router";

export function StoreFooter() {
  return (
    <footer className="mt-24 border-t border-hairline bg-canvas">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 md:grid-cols-4">
          <div className="md:col-span-1">
            <div className="text-lg font-semibold tracking-tight">OPstore</div>
            <p className="mt-3 max-w-[28ch] text-sm text-muted-foreground">
              Considered fashion for women, men and kids — built to last seasons.
            </p>
          </div>
          <div>
            <h4 className="eyebrow mb-5">Shop</h4>
            <ul className="space-y-3 text-sm">
              <li><Link to="/c/$audience" params={{ audience: "women" }} className="text-muted-foreground hover:text-foreground">Women</Link></li>
              <li><Link to="/c/$audience" params={{ audience: "men" }} className="text-muted-foreground hover:text-foreground">Men</Link></li>
              <li><Link to="/c/$audience" params={{ audience: "kids" }} className="text-muted-foreground hover:text-foreground">Kids</Link></li>
              <li><Link to="/blog" className="text-muted-foreground hover:text-foreground">Journal</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="eyebrow mb-5">Help</h4>
            <ul className="space-y-3 text-sm">
              <li><Link to="/pages/$slug" params={{ slug: "shipping" }} className="text-muted-foreground hover:text-foreground">Shipping</Link></li>
              <li><Link to="/pages/$slug" params={{ slug: "refunds" }} className="text-muted-foreground hover:text-foreground">Returns</Link></li>
              <li><Link to="/pages/$slug" params={{ slug: "contact" }} className="text-muted-foreground hover:text-foreground">Contact</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="eyebrow mb-5">Newsletter</h4>
            <p className="text-sm text-muted-foreground mb-4">Quiet updates, never spam.</p>
            <form className="flex border-b border-foreground/60 focus-within:border-accent transition-colors">
              <label htmlFor="footer-newsletter-email" className="sr-only">Email address for newsletter</label>
              <input
                id="footer-newsletter-email"
                type="email"
                aria-label="Email address for newsletter"
                placeholder="Email address"
                className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
              />
              <button type="submit" className="text-[11px] font-semibold uppercase tracking-widest text-foreground hover:text-accent transition-colors">
                Join
              </button>
            </form>
          </div>
        </div>
        <div className="mt-16 flex flex-col gap-3 border-t border-hairline pt-8 text-[11px] uppercase tracking-widest text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} OPstore</p>
          <div className="flex gap-6">
            <Link to="/pages/$slug" params={{ slug: "privacy" }} className="hover:text-foreground">Privacy</Link>
            <Link to="/pages/$slug" params={{ slug: "terms" }} className="hover:text-foreground">Terms</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
