// Paper, leather and stone, made from noise by the browser itself: small
// pictures that repeat, with nothing to download.
const svg = (size, filter, more = '') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><filter id="n" x="0" y="0" width="100%" height="100%">${filter}</filter><rect width="100%" height="100%" filter="url(#n)"/>${more}</svg>`)}")`;
const noise = (f, o, seed) => `<feTurbulence type="fractalNoise" baseFrequency="${f}" numOctaves="${o}" seed="${seed}" stitchTiles="stitch"/>`, tint = (r, g, b, k, less) => `<feColorMatrix values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${k} 0 0 0 ${less}"/>`;
const relief = (f, o, seed, deep, light) => `${noise(f, o, seed)}<feDiffuseLighting in2="SourceGraphic" lighting-color="#fff" surfaceScale="${deep}" diffuseConstant="${light}"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting>`;
let made = null;
export const textures = () => (made = made || {
  '--ib-grain': svg(260, noise(0.7, 3, 4) + tint(0.36, 0.25, 0.1, 0.34, -0.1)),
  '--ib-stain': svg(900, noise(0.006, 3, 9) + tint(0.45, 0.29, 0.09, 1.1, -0.52)),
  '--ib-leather': svg(320, relief(0.42, 3, 7, 1.5, 0.6)),
  '--ib-cork': svg(420, relief(0.24, 3, 5, 2.4, 0.62)),
  '--ib-damask': `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 120"><g fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.6"><g id="a"><path d="M40 6c14 14 22 24 22 36S52 60 40 74C28 60 18 54 18 42S26 20 40 6z"/><path d="M40 20c8 9 12 15 12 22s-5 11-12 18c-7-7-12-11-12-18s4-13 12-22z" fill="#fff" fill-opacity=".1"/><path d="M40 30v24M33 38c3 2 5 4 7 8 2-4 4-6 7-8"/></g><path d="M0 66c14 14 22 24 22 36 0 9-6 14-12 18M80 66c-14 14-22 24-22 36 0 9 6 14 12 18M0 80c8 9 12 15 12 22 0 7-5 11-12 18M80 80c-8 9-12 15-12 22 0 7 5 11 12 18M10 0C6 4 3 8 0 14M70 0c4 4 7 8 10 14"/><path d="M40 74v20M34 84l6 8 6-8"/></g></svg>')}")`,
  '--ib-stone': svg(520, relief(0.035, 5, 12, 5, 1.16)),
});
