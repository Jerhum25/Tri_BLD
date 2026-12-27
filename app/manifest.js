export default function manifest() {
  return {
    name: "Tournées",
    short_name: "Tournées",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f5f8",
    theme_color: "#ffcc00",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
