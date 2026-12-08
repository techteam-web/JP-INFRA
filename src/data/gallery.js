// The Gallery shows the project's renders only: the building elevations and the two
// clubhouses. Add more elevation renders by importing them here, in viewing order.
// import elevation from "../assets/jpinfra hero.png";
import clubMarvel from "../assets/gallery/CLUB-MARVEL.jpg";
import clubNorth from "../assets/gallery/Club North.webp";
// the building's elevation: the Home page's own wide render — the client's updated
// Elevation 1 render (2560 × 1441) — so it fills the screen. (The square Elevation
// Render.webp is still in assets/gallery/, unused.)
import elevation from "../assets/home-hero.webp";

// `note`: the small vertical disclaimer down the slide's right edge. The two clubhouses are
// photographs of the built clubs, retouched; the elevation is a render.
const ACTUAL = "Actual Image (Digitally Enhanced)";

export const GALLERY_IMAGES = [
  { id: "elevation", image: elevation, note: "Artist's Impression" },
  { id: "club-marvel", name: "Club Marvel", image: clubMarvel, note: ACTUAL },
  { id: "club-north", name: "Club North", image: clubNorth, note: ACTUAL },
];

