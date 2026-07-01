import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Product } from "@/lib/types";
import { ProductCard } from "./ProductCard";

export function SuggestionsRail({ products, title = "You may also like" }: { products: Product[]; title?: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  if (!products.length) return null;

  const scrollBy = (dx: number) => scroller.current?.scrollBy({ left: dx, behavior: "smooth" });

  return (
    <section className="mt-24 animate-fade-in">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <span className="eyebrow text-accent">Explore</span>
          <h2 className="mt-1 font-serif text-3xl tracking-tight md:text-4xl">{title}</h2>
        </div>
        <div className="hidden gap-2 md:flex">
          <button
            onClick={() => scrollBy(-400)}
            aria-label="Scroll left"
            className="grid size-10 place-items-center rounded-full border border-hairline transition-colors hover:bg-secondary"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            onClick={() => scrollBy(400)}
            aria-label="Scroll right"
            className="grid size-10 place-items-center rounded-full border border-hairline transition-colors hover:bg-secondary"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div
        ref={scroller}
        className="scroll-fade-x -mx-6 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-6 pb-6 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {products.map((p) => (
          <div key={p.id} className="w-[220px] shrink-0 snap-start sm:w-[260px] md:w-[280px]">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
    </section>
  );
}
