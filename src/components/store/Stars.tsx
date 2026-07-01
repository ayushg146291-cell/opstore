import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function Stars({
  value,
  size = 14,
  className,
  onChange,
}: {
  value: number;
  size?: number;
  className?: string;
  onChange?: (n: number) => void;
}) {
  const interactive = !!onChange;
  return (
    <div className={cn("inline-flex items-center gap-0.5", className)}>
      {[1, 2, 3, 4, 5].map((i) => {
        const filled = value >= i - 0.25;
        const half = !filled && value >= i - 0.75;
        return (
          <button
            key={i}
            type="button"
            disabled={!interactive}
            onClick={() => onChange?.(i)}
            className={cn(
              "shrink-0 transition-transform",
              interactive && "cursor-pointer hover:scale-110 active:scale-95",
              !interactive && "cursor-default",
            )}
            aria-label={`${i} star${i > 1 ? "s" : ""}`}
          >
            <Star
              width={size}
              height={size}
              className={cn(
                "transition-colors",
                filled ? "fill-accent stroke-accent" : half ? "fill-accent/40 stroke-accent" : "fill-transparent stroke-muted-foreground/60",
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
