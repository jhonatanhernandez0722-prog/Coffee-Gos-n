import type { NextConfig } from "next";

// STATIC_EXPORT=1 genera la carpeta `out` con HTML/JS estáticos para subir a un hosting como Hostinger.
// Vercel sigue compilando en modo normal; el backend se consume igual desde Vercel.
const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = staticExport
  ? {
      output: "export",
      // Cada ruta queda como carpeta/index.html, que Apache sirve sin reglas extra.
      trailingSlash: true,
      images: { unoptimized: true },
    }
  : {
      async headers() {
        return [{
          source: "/:path*",
          headers: [{ key: "Cache-Control", value: "no-store, no-cache, must-revalidate" }],
        }];
      },
    };

export default nextConfig;
