"use client";
import { useStore } from "@/lib/store";
import type { StillOptions } from "@/kite/still";
import { KiteStill } from "./KiteStill";

interface Props extends StillOptions {
  label?: string;
  className?: string;
  line?: boolean;
}

/** The SVG kite, wearing whatever design the visitor has chosen. */
export function LiveStill(props: Props) {
  const design = useStore((s) => s.design);
  return <KiteStill design={design} {...props} />;
}
