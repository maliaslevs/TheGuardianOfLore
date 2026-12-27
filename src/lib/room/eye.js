// How tall the person is, in metres, in the rooms and when walking on the 3D map.
// It is kept on their account (map_settings.kept.height, see useMapSettings).
export const USUAL_HEIGHT = 1.6, SHORTEST = 0.6, TALLEST = 3;
let height = USUAL_HEIGHT;
export const setHeight = (m) => { const n = Number(m); height = n >= SHORTEST && n <= TALLEST ? n : USUAL_HEIGHT; };
export const eyeNow = () => height * 0.94; // how high up they see from
export const sayHeight = (m) => { const inches = Math.round(m / 0.0254); return `${m.toFixed(2)} m · ${Math.floor(inches / 12)}′${inches % 12}″`; };
