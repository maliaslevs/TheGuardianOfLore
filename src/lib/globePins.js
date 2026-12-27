// Where a point on a landmass's 2D map sits on the globe, using the same patch
// layout the globe builds its continent meshes with.
export function mapPointToLatLng(c, cd, px, py) {
  const boost = cd.scaleBoost || 1;
  // Ocean padding added around a grown map is spread evenly on each side.
  const s = 0.5 + (px / (c.width || 800) - 0.5) / boost;
  const t = 0.5 + (py / (c.height || 600) - 0.5) / boost;
  const scale = (c.globe_scale || 0.5) * boost;
  const latExtent = 1.2 * scale, lngExtent = 1.2 * scale * (cd.baseAspect || 1);
  const du = (1 - s - 0.5) * lngExtent, dv = (1 - t - 0.5) * latExtent;

  const clat = (c.globe_lat || 0) * Math.PI / 180, clng = (c.globe_lng || 0) * Math.PI / 180;
  const rot = (c.globe_rotation || 0) * Math.PI / 180;
  const cosR = Math.cos(rot), sinR = Math.sin(rot);
  const cx = Math.cos(clat) * Math.cos(clng), cy = Math.sin(clat), cz = Math.cos(clat) * Math.sin(clng);
  const nX = -Math.sin(clat) * Math.cos(clng), nY = Math.cos(clat), nZ = -Math.sin(clat) * Math.sin(clng);
  const eX = -Math.sin(clng), eY = 0, eZ = Math.cos(clng);
  const uX = eX * cosR - nX * sinR, uY = eY * cosR - nY * sinR, uZ = eZ * cosR - nZ * sinR;
  const vX = eX * sinR + nX * cosR, vY = eY * sinR + nY * cosR, vZ = eZ * sinR + nZ * cosR;
  const x = cx + du * uX + dv * vX, y = cy + du * uY + dv * vY, z = cz + du * uZ + dv * vZ;
  const r = Math.hypot(x, y, z);
  return { lat: Math.asin(y / r) * 180 / Math.PI, lng: Math.atan2(z, x) * 180 / Math.PI };
}