# Umucyo, Kigali Universe cinema (concept)

A concept website for a big new cinema in Kigali. Fly over the city at night to the cinema, pick a film, choose your seat in a full 3D hall and watch the screen from that exact seat, order food delivered to your row and seat, then get a ticket with a QR code.

Built by Arnan Mutajiri.

- `site/` is the static site that Vercel serves (set the Vercel root directory to `site`).
- `src/` holds the Three.js source. Rebuild with `npm install` then `npm run build`.

Stack: Three.js, GSAP + ScrollTrigger, Lenis, esbuild. Strict CSP and security headers in `site/vercel.json`.

Not affiliated with Kigali Universe, Marvel Studios or any cinema operator. All films except Avengers: Doomsday are made up.

Live: https://umucyo-cinema.vercel.app (deployed from the `site` folder on Vercel)
