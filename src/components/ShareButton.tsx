"use client";
import { useEffect, useRef, useState } from "react";
import { shareUrl } from "@/lib/store";

interface Props {
  label: string;
  done: string;
  fail: string;
}

export function ShareButton({ label, done, fail }: Props) {
  const [state, setState] = useState<"idle" | "done" | "fail">("idle");
  const [url, setUrl] = useState("");
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state === "fail") field.current?.select();
    if (state !== "done") return;
    const id = setTimeout(() => setState("idle"), 2600);
    return () => clearTimeout(id);
  }, [state]);

  const copy = async () => {
    const link = shareUrl();
    setUrl(link);
    try {
      await navigator.clipboard.writeText(link);
      setState("done");
    } catch {
      setState("fail");
    }
  };

  return (
    <div className="share">
      <button type="button" className="text-button" onClick={copy}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          {state === "done" ? <path d="M4 10.5l4 4 8-9" /> : <path d="M8.2 11.8l3.6-3.6M9 5.6l1.8-1.8a3.6 3.6 0 015 5L14 10.6M11 14.4l-1.8 1.8a3.6 3.6 0 01-5-5L6 9.400" />}
        </svg>
        <span>{state === "done" ? done : label}</span>
      </button>
      <span className="sr" role="status">{state === "done" ? done : ""}</span>
      {state === "fail" && (
        <label className="share-fallback">
          {fail}
          <input ref={field} readOnly value={url} />
        </label>
      )}
    </div>
  );
}
