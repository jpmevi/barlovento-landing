"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Copy } from "@/copy/es";
import { FRAME } from "@/lib/design";
import { tug, useStore } from "@/lib/store";
import { ShareButton } from "./ShareButton";
import { Slot } from "./Slot";

const SHIPPING = 35;
type Field = "name" | "email";
type Errors = Partial<Record<Field, string>>;

interface Props {
  copy: Copy["book"];
  design: Pick<Copy["design"], "sizes" | "patterns" | "shared" | "shareFail">;
}

export function Booking({ copy, design: words }: Props) {
  const design = useStore((s) => s.design);
  const [qty, setQty] = useState(1);
  const [pickup, setPickup] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const result = useRef<HTMLHeadingElement>(null);

  const kit = FRAME[design.size].price * qty;
  const total = kit + (pickup ? 0 : SHIPPING);

  useEffect(() => {
    if (done !== null) result.current?.focus();
  }, [done]);

  const check = (field: Field, raw: string): string | undefined => {
    const v = raw.trim();
    if (field === "name") return v ? undefined : copy.errors.name;
    if (!v) return copy.errors.email;
    return /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(v) ? undefined : copy.errors.emailBad;
  };

  const put = (field: Field, message: string | undefined) =>
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const next: Errors = {};
    for (const f of ["name", "email"] as const) {
      const m = check(f, String(data.get(f) ?? ""));
      if (m) next[f] = m;
    }
    setErrors(next);
    const first = (["name", "email"] as const).find((f) => next[f]);
    if (first) {
      form.current?.querySelector<HTMLInputElement>(`[name=${first}]`)?.focus();
      return;
    }
    // Demo: the reservation ends here. Nothing leaves the browser.
    setDone(String(data.get("name")).trim().split(/\s+/)[0] ?? "");
    tug();
  };

  const count = Object.keys(errors).length;
  const field = (name: Field, type: string, label: string, auto: string) => (
    <div className="field">
      <label htmlFor={`f-${name}`}>{label}</label>
      <input
        id={`f-${name}`}
        name={name}
        type={type}
        autoComplete={auto}
        maxLength={name === "name" ? 80 : 254}
        required
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `e-${name}` : undefined}
        onBlur={(e) => e.target.value && put(name, check(name, e.target.value))}
        onChange={(e) => errors[name] && put(name, check(name, e.target.value))}
      />
      {errors[name] && (
        <p className="error" id={`e-${name}`}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2l8.500 15.500h-17zM10 8v4.500M10 14.500v.500" /></svg>
          {errors[name]}
        </p>
      )}
    </div>
  );

  const item = copy.doneItem
    .replace("{qty}", String(qty))
    .replace("{size}", words.sizes[design.size].name)
    .replace("{pattern}", words.patterns[design.pattern]);

  return (
    <section id="reserva" className="sheet book" data-dock="hide">
      <div className="wrap book-grid">
        <div className="book-head">
          <h2>{copy.title}</h2>
          <p className="demo-note">{copy.demo}</p>
        </div>
        <Slot name="book" pose={{ pitch: 0.24, yaw: 0.22, roll: -0.12 }} tail={false} />
        {done === null ? (
          <form ref={form} className="needs-js" onSubmit={submit} noValidate>
            <div className="fields">
              {field("name", "text", copy.name, "name")}
              {field("email", "email", copy.email, "email")}
              <fieldset className="choice">
                <legend>{copy.delivery}</legend>
                <label>
                  <input type="radio" name="delivery" checked={!pickup} onChange={() => setPickup(false)} />
                  <span><b>{copy.ship}</b>{copy.shipNote}</span>
                </label>
                <label>
                  <input type="radio" name="delivery" checked={pickup} onChange={() => setPickup(true)} />
                  <span><b>{copy.pick}</b>{copy.pickNote}</span>
                </label>
              </fieldset>
              <div className="field qty">
                <label htmlFor="f-qty">{copy.qty}</label>
                <select id="f-qty" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
                  {[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}
                </select>
              </div>
            </div>
            <div className="bill">
              <h3>{copy.summary}</h3>
              <dl>
                <div><dt>{item}</dt><dd>Q{kit}</dd></div>
                <div><dt>{copy.shipping}</dt><dd>{pickup ? copy.free : `Q${SHIPPING}`}</dd></div>
                <div className="total"><dt>{copy.total}</dt><dd>Q{total}</dd></div>
              </dl>
              <a href="#diseno">{copy.change}</a>
              <p className="error form-error" role="alert">
                {count > 0 && (count === 1 ? copy.errors.summary.one : copy.errors.summary.many.replace("{n}", String(count)))}
              </p>
              <button className="button big" type="submit" data-kite-anchor="">{copy.submit}</button>
              <p className="demo-note">{copy.demo}</p>
            </div>
          </form>
        ) : (
          <div className="done">
            <h3 ref={result} tabIndex={-1}>{copy.doneTitle.replace("{name}", done)}</h3>
            <p className="done-text">{copy.doneText}</p>
            <dl>
              <div><dt>{item}</dt><dd>Q{kit}</dd></div>
              <div><dt>{copy.shipping}</dt><dd>{pickup ? copy.free : `Q${SHIPPING}`}</dd></div>
              <div className="total"><dt>{copy.total}</dt><dd>Q{total}</dd></div>
            </dl>
            <ShareButton label={copy.copy} done={words.shared} fail={words.shareFail} />
            <button type="button" className="button" data-kite-anchor="" onClick={() => setDone(null)}>{copy.again}</button>
          </div>
        )}
        <noscript><p className="noscript">{copy.noscript}</p></noscript>
      </div>
    </section>
  );
}
