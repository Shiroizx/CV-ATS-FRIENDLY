import { Font } from "@react-pdf/renderer";

const fontBase =
  typeof window !== "undefined" && window.location?.origin
    ? `${window.location.origin}/fonts`
    : "public/fonts";

Font.register({
  family: "Inter",
  fonts: [
    { src: `${fontBase}/Inter-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/Inter-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/Inter-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
    { src: `${fontBase}/Inter-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
  ],
});

Font.register({
  family: "Plus Jakarta Sans",
  fonts: [
    { src: `${fontBase}/PlusJakartaSans-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/PlusJakartaSans-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/PlusJakartaSans-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
    { src: `${fontBase}/PlusJakartaSans-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
    { src: `${fontBase}/PlusJakartaSans-ExtraBold.ttf`, fontWeight: 800, fontStyle: "normal" },
  ],
});

Font.register({
  family: "DM Sans",
  fonts: [
    { src: `${fontBase}/DMSans-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/DMSans-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/DMSans-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
    { src: `${fontBase}/DMSans-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
  ],
});

Font.register({
  family: "Outfit",
  fonts: [
    { src: `${fontBase}/Outfit-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/Outfit-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/Outfit-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
    { src: `${fontBase}/Outfit-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
    { src: `${fontBase}/Outfit-ExtraBold.ttf`, fontWeight: 800, fontStyle: "normal" },
  ],
});

Font.register({
  family: "Lora",
  fonts: [
    { src: `${fontBase}/Lora-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/Lora-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/Lora-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
    { src: `${fontBase}/Lora-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
  ],
});

Font.register({
  family: "JetBrains Mono",
  fonts: [
    { src: `${fontBase}/JetBrainsMono-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/JetBrainsMono-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/JetBrainsMono-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
  ],
});

Font.register({
  family: "Space Grotesk",
  fonts: [
    { src: `${fontBase}/SpaceGrotesk-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/SpaceGrotesk-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/SpaceGrotesk-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
    { src: `${fontBase}/SpaceGrotesk-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
  ],
});

Font.register({
  family: "Chakra Petch",
  fonts: [
    { src: `${fontBase}/ChakraPetch-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/ChakraPetch-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/ChakraPetch-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
    { src: `${fontBase}/ChakraPetch-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
  ],
});

Font.register({
  family: "IBM Plex Mono",
  fonts: [
    { src: `${fontBase}/IBMPlexMono-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/IBMPlexMono-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/IBMPlexMono-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
    { src: `${fontBase}/IBMPlexMono-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
  ],
});

Font.register({
  family: "Syne",
  fonts: [
    { src: `${fontBase}/Syne-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/Syne-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/Syne-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
    { src: `${fontBase}/Syne-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
    { src: `${fontBase}/Syne-ExtraBold.ttf`, fontWeight: 800, fontStyle: "normal" },
  ],
});

Font.register({
  family: "Space Mono",
  fonts: [
    { src: `${fontBase}/SpaceMono-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/SpaceMono-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
  ],
});

Font.register({
  family: "Fredoka",
  fonts: [
    { src: `${fontBase}/Fredoka-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/Fredoka-Medium.ttf`, fontWeight: 500, fontStyle: "normal" },
    { src: `${fontBase}/Fredoka-SemiBold.ttf`, fontWeight: 600, fontStyle: "normal" },
    { src: `${fontBase}/Fredoka-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
  ],
});

Font.register({
  family: "Comic Neue",
  fonts: [
    { src: `${fontBase}/ComicNeue-Regular.ttf`, fontWeight: 400, fontStyle: "normal" },
    { src: `${fontBase}/ComicNeue-Bold.ttf`, fontWeight: 700, fontStyle: "normal" },
  ],
});

// Nonaktifkan auto-hyphenation agar pemotongan kata bersih
Font.registerHyphenationCallback((word) => [word]);

export {};
