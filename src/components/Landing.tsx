import type { Copy } from "@/copy/es";
import { FRAME, SIZES } from "@/lib/design";
import { REST_NARROW, tip } from "@/kite/geometry";
import { Booking } from "./Booking";
import { Build } from "./Build";
import { Designer } from "./Designer";
import { Dock } from "./Dock";
import { Flight } from "./Flight";
import { Header } from "./Header";
import { LiveStill } from "./LiveStill";
import { Slot } from "./Slot";
import { Wind } from "./Wind";

const REPO = "https://github.com/jpmevi/barlovento-landing";

/** Sunlight through sixteen glued wedges of yellow paper. */
function Rays() {
  const wedges = (from: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = tip(i * 2 + from, 16);
      const b = tip(i * 2 + from + 1, 16);
      return `M0 0L${(a[0] * 100).toFixed(1)} ${(a[1] * 100).toFixed(1)} ${(b[0] * 100).toFixed(1)} ${(b[1] * 100).toFixed(1)}z`;
    }).join("");
  return (
    <svg className="rays" viewBox="-50 -50 100 100" aria-hidden="true">
      <path d={wedges(0)} />
      <circle r="26" />
    </svg>
  );
}

export function Landing({ copy }: { copy: Copy }) {
  const { hero, parts, care, footer } = copy;
  const t = care.table;
  return (
    <>
      <a className="skip" href="#contenido">{copy.skip}</a>
      <Flight />
      <main id="contenido">
        <section id="inicio" className="sheet hero" data-dock="hide">
          <Rays />
          <Header copy={{ nav: copy.nav, other: copy.other, lang: copy.lang }} />
          <div className="wrap hero-grid">
            <Slot name="hero" label={hero.kite} narrow={REST_NARROW} line />
            <div className="hero-text">
              <h1>
                {hero.title.map((line, i) => (
                  <span key={line}>{line}{i < hero.title.length - 1 ? " " : ""}</span>
                ))}
              </h1>
              <p className="lead">{hero.lead}</p>
              <div className="hero-actions">
                <a className="button big tied" href="#reserva" data-kite-anchor="">{hero.cta}</a>
                <p>
                  <b>{hero.price}</b>
                  <a href="#diseno">{hero.second}</a>
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="piezas" className="sheet parts">
          <div className="wrap parts-grid">
            <div className="parts-stage">
              <Slot name="parts" label={parts.exploded} pose={{ pitch: 1, yaw: 0, roll: 0.42 }} explode={1} tail={false} />
            </div>
            <div className="parts-text">
              <h2>{parts.title}</h2>
              {parts.items.map((p) => (
                <article key={p.name}>
                  <div data-kite-piece="">
                    <h3>{p.name}</h3>
                    <p>{p.why}</p>
                    <p className="fact">{p.fact}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <Build copy={copy.build} />
        <Designer copy={copy.design} />
        <Wind copy={copy.wind} />

        <section id="preguntas" className="sheet care">
          <div className="wrap care-grid">
            <div className="care-safety">
              <h2>{care.title}</h2>
              <p className="lead">{care.lead}</p>
              <ul>
                {care.rules.map((r) => <li key={r}>{r}</li>)}
              </ul>
            </div>
            <Slot name="care" />
            <div className="care-box">
              <h3 id="caja">{care.boxTitle}</h3>
              <table aria-labelledby="caja">
                <thead>
                  <tr>
                    <th scope="col">{t.size}</th>
                    {SIZES.map((s) => <th scope="col" key={s}>{copy.design.sizes[s].name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  <tr><th scope="row">{t.rows.cm}</th>{SIZES.map((s) => <td key={s}>{FRAME[s].cm} cm</td>)}</tr>
                  <tr><th scope="row">{t.rows.spars}</th>{SIZES.map((s) => <td key={s}>{FRAME[s].spars}</td>)}</tr>
                  <tr><th scope="row">{t.rows.paper}</th>{SIZES.map((s) => <td key={s}>{FRAME[s].sides}</td>)}</tr>
                  <tr><th scope="row">{t.rows.line}</th>{SIZES.map((s) => <td key={s}>60 m</td>)}</tr>
                  <tr><th scope="row">{t.rows.ages}</th>{SIZES.map((s) => <td key={s}>{t.ages[s]}</td>)}</tr>
                  <tr className="price"><th scope="row">{t.rows.price}</th>{SIZES.map((s) => <td key={s}>Q{FRAME[s].price}</td>)}</tr>
                </tbody>
              </table>
              <p>{t.extra}</p>
            </div>
            <div className="care-faq">
              <h3>{care.faqTitle}</h3>
              {care.faq.map(([q, a]) => (
                <details key={q} name="faq">
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <Booking
          copy={copy.book}
          design={{
            sizes: copy.design.sizes,
            patterns: copy.design.patterns,
            shared: copy.design.shared,
            shareFail: copy.design.shareFail,
          }}
        />
        <div className="print-only">
          <LiveStill tail={false} />
          <p>{copy.print.design}</p>
        </div>
      </main>
      <footer className="sheet footer" data-dock="hide">
        <div className="wrap">
          <p className="footer-demo">{footer.demo}</p>
          <div className="footer-row">
            <p>{footer.privacy}</p>
            <p>{footer.author}</p>
            <ul>
              <li><a href={REPO}>{footer.code}</a></li>
              <li><a href={copy.other.href} lang={copy.lang === "es" ? "en" : "es"}>{copy.other.label}</a></li>
              <li><a href="#inicio">{footer.top}</a></li>
            </ul>
          </div>
        </div>
      </footer>
      <Dock copy={copy.dock} sizes={copy.design.sizes} />
    </>
  );
}
