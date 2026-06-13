import { DEFAULT_CURRENCY, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Price({
  amount,
  compareAt,
  currency = DEFAULT_CURRENCY,
  className,
}: {
  amount: number;
  compareAt?: number;
  currency?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      <span className={cn("font-medium", compareAt && "text-sale")}>{formatPrice(amount, currency)}</span>
      {compareAt && (
        <span className="text-sm text-muted-foreground line-through">{formatPrice(compareAt, currency)}</span>
      )}
    </span>
  );
}
