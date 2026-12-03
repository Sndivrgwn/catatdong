import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CatatDong — Pengelola Keuangan",
    short_name: "CatatDong",
    description:
      "Aplikasi pencatat dan pengelola keuangan pribadi & keluarga yang akurat, cepat, dan aman.",
    start_url: "/dashboard",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF9F6",
    theme_color: "#FFDE59",
    lang: "id",
    categories: ["finance", "productivity"],
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Catat Transaksi",
        short_name: "Catat",
        description: "Buka form catat transaksi cepat",
        url: "/dashboard?quick=1",
        icons: [{ src: "/icons/icon.svg", sizes: "any" }],
      },
      {
        name: "Anggaran",
        short_name: "Anggaran",
        description: "Lihat batas anggaran bulan ini",
        url: "/budgets",
        icons: [{ src: "/icons/icon.svg", sizes: "any" }],
      },
    ],
  };
}
