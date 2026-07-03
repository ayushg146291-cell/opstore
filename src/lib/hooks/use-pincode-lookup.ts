import { useEffect, useRef, useState } from "react";

export interface PincodeInfo {
  city: string;
  state: string;
  country: "India";
}

const cache = new Map<string, PincodeInfo | null>();

/** Look up an Indian PIN code via the free India Post API (debounced). */
export function usePincodeLookup(pincode: string) {
  const [info, setInfo] = useState<PincodeInfo | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "invalid" | "error">("idle");
  const reqId = useRef(0);

  useEffect(() => {
    const pin = pincode.replace(/\D+/g, "");
    if (pin.length !== 6 || !/^[1-9]/.test(pin)) {
      setInfo(null);
      setStatus(pin.length === 0 ? "idle" : "loading");
      return;
    }

    if (cache.has(pin)) {
      const cached = cache.get(pin) ?? null;
      setInfo(cached);
      setStatus(cached ? "ok" : "invalid");
      return;
    }

    const id = ++reqId.current;
    setStatus("loading");
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
        const j: unknown = await res.json();
        const arr = Array.isArray(j) ? (j as Array<{ Status: string; PostOffice: Array<{ District: string; State: string }> | null }>) : [];
        const entry = arr[0];
        const po = entry?.PostOffice?.[0];
        if (id !== reqId.current) return;
        if (entry?.Status === "Success" && po) {
          const result: PincodeInfo = { city: po.District, state: po.State, country: "India" };
          cache.set(pin, result);
          setInfo(result);
          setStatus("ok");
        } else {
          cache.set(pin, null);
          setInfo(null);
          setStatus("invalid");
        }
      } catch {
        if (id !== reqId.current) return;
        setStatus("error");
      }
    }, 400);

    return () => clearTimeout(t);
  }, [pincode]);

  return { info, status };
}
