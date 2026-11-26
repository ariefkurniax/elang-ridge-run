// Elang Ridge Run — constants, palette and the three missions.
//
// The route runs along +distance in metres: home runway at 0, the coastal
// destination strip at about 8,800. Lateral offset is in metres either side
// of the route centreline; altitude is in metres above sea level. Speeds are
// knots in the HUD, metres per second inside the flight model.

export const VIEW = { width: 1280, height: 720 };

export const ROUTE = {
  homeRunway: { from: 0, to: 520, alt: 8, lat: 0, heading: 0 },
  destRunway: { from: 8300, to: 9200, alt: 10, lat: 0, heading: 0 },
  end: 9250,
};

/** Islands the route crosses: centre distance, half-width, peak, centre lat. */
export const ISLANDS = [
  { center: 1900, half: 550, peak: 150, lat: -10, latHalf: 150 },
  { center: 4100, half: 700, peak: 265, lat: 15, latHalf: 170 },
  { center: 6400, half: 500, peak: 140, lat: -20, latHalf: 140 },
  { center: 7900, half: 350, peak: 70, lat: 5, latHalf: 120 },
];

export const PHYSICS = {
  /** Takeoff rotation speed, knots. */
  rotateKt: 58,
  /** Stall speed, knots: below it the wing stops flying and she sinks. */
  stallKt: 55,
  /** Speed at full throttle, knots. */
  maxKt: 185,
  /** Speed at idle, knots. */
  minKt: 42,
  /** Pitch limits, degrees. */
  pitchMin: -18,
  pitchMax: 22,
  /** Bank limit, degrees. */
  bankMax: 60,
  /** Fuel burn, percent per second: base + throttle * perThrottle. */
  fuelBase: 0.15,
  fuelPerThrottle: 0.45,
  /** Landing window: vertical speed must be gentler than this, m/s. */
  landingVsMax: -8.5,
  /** Landing window: speed must be inside this, knots. */
  landingKtMin: 55,
  landingKtMax: 125,
  /** Landing window: bank must be inside this, degrees. */
  landingBankMax: 15,
  /** Landing window: lateral offset must be inside this, metres. */
  landingLatMax: 18,
  /** Ring capture: within this many metres along the route of a ring. */
  ringAlong: 32,
  /** Ring capture radius, metres beyond the ring's own radius. */
  ringSlack: 9,
  /** Crash when closer than this to the terrain, metres. */
  terrainClearance: 3,
};

export const SCORE = {
  ring: 500,
  ringCentred: 100,
  landingBase: 1000,
  landingSoftMax: 600,
  fuelPerPercent: 5,
  timePerSecond: 2,
};

/** Gold ring: distance along the route, lateral offset, altitude, radius. */
function ring(dist, lat, alt, radius = 26) {
  return { dist, lat, alt, radius };
}

export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Ring Run',
    subtitle: 'Cincin Langit',
    blurb: 'Thread 8 gold rings over the ridge, then bring her home onto the coastal strip.',
    rings: [
      ring(900, 0, 150), ring(1700, -35, 210), ring(2500, 25, 260),
      ring(3400, -15, 300), ring(4300, 30, 320), ring(5200, -30, 280),
      ring(6100, 10, 230), ring(7000, -20, 180),
    ],
    fuel: 100,
    wind: 0,
    timeLimit: 0,
    clouds: 10,
    rain: false,
  },
  {
    id: 'courier',
    name: 'Island Courier',
    subtitle: 'Paket Pulau',
    blurb: 'Pick up the parcel ring at Pulau Api, deliver it to Pulau Karang, then land. Fuel is tight — throttle discipline pays.',
    rings: [
      ring(1800, -10, 200, 30), ring(4100, 15, 300, 30),
      ring(6400, -20, 210, 30), ring(7900, 5, 160, 30),
    ],
    fuel: 80,
    wind: 0.4,
    timeLimit: 0,
    clouds: 8,
    rain: false,
  },
  {
    id: 'storm',
    name: 'Storm Rescue',
    subtitle: 'Badai',
    blurb: 'Six rings in gusting wind and rain, against the clock. Land before the fuel or the time runs out.',
    rings: [
      ring(1200, 20, 190), ring(2400, -30, 250), ring(3600, 25, 300),
      ring(4800, -25, 290), ring(6000, 15, 230), ring(7200, -10, 180),
    ],
    fuel: 90,
    wind: 1,
    timeLimit: 240,
    clouds: 16,
    rain: true,
  },
];

/** Dawn palette: one style for sky, sea, terrain and the aircraft livery. */
export const PALETTE = {
  skyTop: '#2b4a7a',
  skyMid: '#7fa8c9',
  skyLow: '#f2b06e',
  sun: '#ffd98a',
  sunGlow: 'rgba(255, 217, 138, 0.55)',
  sea: '#2e6f8e',
  seaDeep: '#1d4e6b',
  sand: '#d9c08a',
  grass: '#5d8a4a',
  forest: '#3d6b34',
  rock: '#7a6a58',
  snow: '#e8ecf0',
  cloud: 'rgba(255, 255, 255, 0.88)',
  cloudShade: 'rgba(210, 220, 235, 0.7)',
  runway: '#3a3f46',
  runwayLine: '#f5f2e8',
  ring: '#ffc93c',
  ringGlow: 'rgba(255, 201, 60, 0.75)',
  hud: '#eaf6ff',
  hudDim: 'rgba(234, 246, 255, 0.65)',
  hudAmber: '#ffb02e',
  hudRed: '#ff5a4e',
  hudGreen: '#7be07b',
  panel: 'rgba(10, 24, 40, 0.62)',
  liveryOrange: '#e8702a',
  liveryWhite: '#f4f1e8',
  liveryTeal: '#1f7a6d',
};
