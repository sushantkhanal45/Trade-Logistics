/**
 * Hero background photos, in display order. Each caption (in the dictionary, home.slides)
 * names the place shown; these are not photos of the firm's own operations.
 *
 * DEMO PHOTOS: Wikimedia Commons, CC BY-SA, so the author is credited on screen. Replace
 * with the client's own photos (warehouse, trucks, border shipments) before launch; the
 * credit line then goes away by setting credit to "".
 */
export type HeroSlide = {
  src: string;
  /** Shown as "Photo: {credit}" under the controls; empty for the client's own photos. */
  credit: string;
};

export const HERO_SLIDES: HeroSlide[] = [
  {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Port_of_Singapore.jpg/1920px-Port_of_Singapore.jpg",
    credit: "Aaaatu, Wikimedia Commons, CC BY-SA 4.0",
  },
  {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Nepal_India_Border_gate_Sonauli.jpg/1920px-Nepal_India_Border_gate_Sonauli.jpg",
    credit: "Sanu N, Wikimedia Commons, CC BY-SA 4.0",
  },
  {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Birmingham_Wholesale_Markets.jpg/1920px-Birmingham_Wholesale_Markets.jpg",
    credit: "star-one, Wikimedia Commons, CC BY-SA 2.0",
  },
];
