/** Convert a location into a reusable unit-sphere vector. */
export function cityVector(latitude, longitude) {
  const lat = Number(latitude) * Math.PI / 180;
  const lon = Number(longitude) * Math.PI / 180;
  const latitudeRadius = Math.cos(lat);
  return {
    x: latitudeRadius * Math.sin(lon),
    y: Math.sin(lat),
    z: latitudeRadius * Math.cos(lon)
  };
}

/** Build one projection for a frame so yaw/pitch trigonometry is shared by every marker. */
export function createGlobeProjector({ yaw, pitch, width, height, radiusPx }) {
  const yawCos = Math.cos(yaw);
  const yawSin = Math.sin(yaw);
  const pitchCos = Math.cos(pitch);
  const pitchSin = Math.sin(pitch);
  const viewportWidth = Math.max(1, width);
  const viewportHeight = Math.max(1, height);
  const scale = 3.55 / 2.75;
  const scaleX = radiusPx * 2 / viewportWidth * scale;
  const scaleY = radiusPx * 2 / viewportHeight * scale;

  return (point) => {
    const x = point.x * yawCos + point.z * yawSin;
    const yawZ = -point.x * yawSin + point.z * yawCos;
    const y = point.y * pitchCos - yawZ * pitchSin;
    const z = point.y * pitchSin + yawZ * pitchCos;
    const perspective = 2.75 / (3.55 - z);
    return {
      x: (x * scaleX * perspective + 1) * viewportWidth / 2,
      y: (1 - y * scaleY * perspective) * viewportHeight / 2,
      visible: z > -0.04
    };
  };
}
