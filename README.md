# Barlovento

Landing page for a made-up Guatemalan brand that sells kits to build a tissue paper and bamboo kite in one afternoon. One kite tells the whole story: it flies over the headline, comes apart into its pieces, gets built step by step, takes the colors you choose and ends up tied to the reservation button.

**Live:** https://barlovento-landing.vercel.app · [English version](https://barlovento-landing.vercel.app/en) · [Leer en español](#en-español)

> This is a demo project. The brand, prices and shipping are invented. The form sends nothing and charges nothing.

![The hero: a large paper kite tied by its string to the reservation button](docs/inicio.webp)

| Pieces | Build |
| --- | --- |
| ![The kite taken apart in layers](docs/piezas.webp) | ![Paper wedges being glued onto the frame](docs/armado.webp) |
| **Design** | **Wind** |
| ![The designer with size, pattern and paper controls](docs/diseno.webp) | ![The wind slider with the kite in flight](docs/viento.webp) |

![Four phone screens: hero, pieces, build and designer](docs/movil.webp)

## Design decisions

**Backlight.** The sun is behind the page. Every section is a sheet of dyed tissue paper glued over the previous one, and the strip where two sheets overlap is darker, as it is on a real kite. There are no cards and almost no shadows: paper, light and one string.

**The string is the call to action.** In the hero and in the reservation, the flying line is physically tied to the button.

**Size changes the structure.** 60, 90 and 120 cm kites have 3, 4 and 6 bamboo sticks. They are different frames, not one drawing scaled up.

**Original patterns.** Rumbo, Molinete, Lucero, Grada and Filo are plain radial geometry drawn for this project. They do not reproduce the work of real kite makers or Indigenous textiles.

**Type.** Protest Strike for headlines, because its strokes end in a slanted scissor cut. Familjen Grotesk for everything else. Both are self-hosted under the SIL Open Font License.

**Two languages, written twice.** Spanish uses the Guatemalan *vos*. English is its own text, not a word-for-word translation.

**Phones get their own layout.** The kite sits on top, words and controls stay near the thumb, the designer splits into three tabs and the string changes side.

## Why WebGL

The paper has to billow, ripple and let light through, and each of those depends on the slope of the sheet at every point. SVG would need hundreds of paths updated per frame, and Canvas 2D cannot shade a curved surface without slicing it into tiny polygons. WebGL2 does it with two small shaders and a handful of draw calls, with no 3D library.

SVG still has a job. The server renders the same kite from the same geometry and pose, so it is in the HTML before any script runs. It stays when there is no JavaScript or no WebGL2.

| File | What it does |
| --- | --- |
| `src/kite/geometry.ts` | Frame, patterns and pose, shared by SVG and WebGL |
| `src/kite/simulation.ts` | Wind, weight, a string that only pulls, sprung attitude, 27-mass tail |
| `src/kite/engine.ts` | Reads the layout and the visitor's hands, tells the simulation where to fly |
| `src/kite/worker.ts` | Runs simulation and drawing off the main thread |
| `src/kite/stages.ts` | What the kite looks like in each section |

Physics and drawing run in a worker through `OffscreenCanvas`, with a main-thread fallback. If frames get slow, the canvas gives up resolution before it gives up smoothness. It stops drawing when the kite is off screen and stops completely when the tab is hidden.

## Accessibility and privacy

- Every control works with a keyboard and has a name, including the designer. A button stops the kite.
- With reduced motion the kite is drawn still in each stage and nothing glides.
- All the information can be read without JavaScript. Printing gives you a build guide with your own design.
- No cookies, trackers, database or keys. Static pages cannot carry a nonce, so `scripts/seal.mjs` hashes each inline script into a strict Content Security Policy.

## Run it

Requires Node 22 or newer.

```sh
npm ci
npm run dev        # development
npm run build      # static export into ./out
npm start          # serves ./out with the production headers
npx playwright install chromium
npm test           # browser tests, desktop and phone (after a build)
```

Set `CHROME_PATH` to use an installed Chrome, or `BASE_URL` to test a published site.

## En español

Landing page de una marca ficticia de Guatemala que vende kits para armar un barrilete de papel de china y bambú en una tarde. Un solo barrilete cuenta toda la historia: vuela sobre el título, se desarma en sus piezas, se arma paso a paso, toma los colores que elegís y termina amarrado al botón de reserva.

> Es un proyecto de demostración. La marca, los precios y los envíos son inventados. El formulario no envía ni cobra nada.

### Decisiones de diseño

- **Contraluz.** El sol está detrás de la página. Cada sección es un pliego de papel teñido pegado sobre el anterior, y la franja donde se traslapan es más oscura, como en un barrilete real.
- **El hilo es la llamada a la acción.** En el inicio y en la reserva, el hilo está amarrado al botón.
- **El tamaño cambia la estructura.** Los de 60, 90 y 120 cm llevan 3, 4 y 6 varillas.
- **Patrones originales.** Son geometría radial dibujada para este proyecto. No reproducen obras de barrileteros reales ni textiles de comunidades indígenas.
- **Tipografía.** Protest Strike en títulos, porque sus trazos terminan en un corte inclinado de tijera. Familjen Grotesk en lo demás.
- **Celular rediseñado.** El barrilete va arriba, los textos y controles quedan cerca del pulgar y el diseñador se divide en tres pestañas.

### Por qué WebGL

El papel tiene que inflarse, ondular y dejar pasar la luz, y todo eso depende de la inclinación de la hoja en cada punto. SVG obligaría a mover cientos de trazos por cuadro y Canvas 2D no sombrea una superficie curva. WebGL2 lo resuelve con dos shaders pequeños y sin librerías 3D. El servidor dibuja el mismo barrilete en SVG, así que se ve antes de que cargue cualquier script y se queda si no hay JavaScript o WebGL2.

La física y el dibujo corren en un worker para no frenar la página. Los comandos para ejecutarlo están [arriba](#run-it).

## Author

Juan Pablo Meza ([@jpmevi](https://github.com/jpmevi))
