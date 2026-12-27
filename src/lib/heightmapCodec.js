// Compact heightmap encoding: quantize 0-1 floats to single bytes and base64-pack.
// Reduces a 200×150 heightmap from ~120KB of JSON numbers to ~27KB base64.

export function encodeHeightmap(heightmap, cols, rows) {
  const arr = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      arr[y * cols + x] = Math.round((heightmap[y][x] || 0) * 255);
    }
  }
  let binary = '';
  const chunk = 8192;
  for (let i = 0; i < arr.length; i += chunk) {
    binary += String.fromCharCode.apply(null, arr.subarray(i, Math.min(i + chunk, arr.length)));
  }
  return btoa(binary);
}

export function decodeHeightmap(encoded, cols, rows) {
  const binary = atob(encoded);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    arr[i] = binary.charCodeAt(i);
  }
  const heightmap = [];
  for (let y = 0; y < rows; y++) {
    const row = new Float32Array(cols);
    for (let x = 0; x < cols; x++) {
      row[x] = arr[y * cols + x] / 255;
    }
    heightmap.push(row);
  }
  return heightmap;
}