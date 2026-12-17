import type { PageSection } from "@/lib/content";
import { CAKE_H, CAKE_W, cakeSvg, DEFAULT_DESIGN, type CakeDesign } from "@/lib/cake";

/** Cakes drawn by the site's own tool from three of its own designs. */
const DRAWN: { title: string; design: CakeDesign }[] = [
  { title: "Drawn by the tool: a heart with a name", design: { ...DEFAULT_DESIGN } },
  { title: "Drawn by the tool: three tiers with sprinkles", design: { ...DEFAULT_DESIGN, shape: "round", tiers: 3, frosting: "vanilla", drip: "none", piping: "dots", topping: "sprinkles", candles: 6, name: "Dad", message: "Happy 50th!" } },
  { title: "Drawn by the tool: a square cake with cherries", design: { ...DEFAULT_DESIGN, shape: "square", tiers: 1, frosting: "blue", drip: "white", topping: "cherries", candles: 2, name: "Lina", message: "You did it!" } },
];

/** Each example photo's own proportions (lib/image-manifest.json), so the grid reserves its box before it loads. */
const RATIO: Record<string, [number, number]> = {
  "/images/derived/birthday-cake-candles.w960.avif": [960, 640],
  "/images/derived/cake-sprinkles-toppings.w480.avif": [480, 720],
  "/images/derived/cake-page-birthday-cake.w960.avif": [960, 640],
};

// An <img> needs the namespace declared to read an SVG by data URL.
const withNs = (svg: string): string => svg.replace("<svg", `<svg width="${CAKE_W}" height="${CAKE_H}"`);

export default function ExampleCakes({ section }: { section?: PageSection }) {
  const photos = section?.steps ?? [];
  return (
    <div className="examples">
      {DRAWN.map((ex) => (
        <figure className="figure" key={ex.title}>
          <img src={`data:image/svg+xml;utf8,${encodeURIComponent(withNs(cakeSvg(ex.design, { lit: true })))}`} width={CAKE_W} height={CAKE_H} alt={ex.title} loading="lazy" style={{ objectFit: "contain" }} />
          <figcaption>{ex.title}</figcaption>
        </figure>
      ))}
      {photos.map((step) => {
        const img = step.image;
        if (!img) return null;
        return (
          <figure className="figure" key={img.src}>
            <img src={img.src} alt={img.alt} width={RATIO[img.src]?.[0] ?? 960} height={RATIO[img.src]?.[1] ?? 640} loading="lazy" />
            <figcaption>{step.title}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}
