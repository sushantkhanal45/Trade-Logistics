/**
 * Photos of the Terai and its trade for page banners, and the border crossing beside
 * Import & Export on the home page. Each caption (in the dictionary, home.slides, by id) says what the
 * photo shows; these are not photos of the firm's own operations.
 *
 * DEMO PHOTOS: Wikimedia Commons, CC BY-SA, so the author and licence are credited on
 * screen. Before launch, replace them with the client's own photos (uploaded to Cloudinary)
 * and set credit to "", which hides the credit line.
 *
 * Wikimedia links are given at 1920px, the largest copy wanted; wherever they are shown, the
 * site's image loader (lib/image-loader.ts) asks for the smallest copy that fills the space.
 */
export type HomePhotoId = "terai" | "paddy" | "harvest" | "trucks" | "border";

export type HomePhoto = {
  id: HomePhotoId;
  src: string;
  /** Shown as "Photo: {credit}"; empty for the client's own photos. */
  credit: string;
  /** Page the caption opens, after /{locale}; left out when no page fits the photo. */
  href?: string;
};

export const HERO_SLIDES: HomePhoto[] = [
  {
    id: "terai",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Greenery_of_terai.jpg/1920px-Greenery_of_terai.jpg",
    credit: "Akash cdy, Wikimedia Commons, CC BY-SA 4.0",
  },
  {
    id: "paddy",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Agriculture_season.jpg/1920px-Agriculture_season.jpg",
    credit: "Deepakmalla1, Wikimedia Commons, CC BY-SA 4.0",
    href: "/products/grocery",
  },
  {
    id: "harvest",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Daily_lifestyle_in_Terai%2C_Nepal.jpg/1920px-Daily_lifestyle_in_Terai%2C_Nepal.jpg",
    credit: "Sunuwargr, Wikimedia Commons, CC BY-SA 4.0",
  },
  {
    id: "trucks",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Tata_Trucks_in_Nepal.jpg/1920px-Tata_Trucks_in_Nepal.jpg",
    credit: "Sergey Ashmarin, Wikimedia Commons, CC BY-SA 3.0",
    href: "/delivery",
  },
];

export const BORDER_PHOTO: HomePhoto = {
  id: "border",
  src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Nepal_India_Border_gate_Sonauli.jpg/1920px-Nepal_India_Border_gate_Sonauli.jpg",
  credit: "Sanu N, Wikimedia Commons, CC BY-SA 4.0",
};
