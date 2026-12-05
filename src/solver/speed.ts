import type { sampleLane } from "./geometry.ts";
import { wrap } from "./geometry.ts";

export const roadSpeeds = { country: 8.3, avenue: 16.7, highway: 30.6 };
export const BIN_METERS = 3;
const WINDOW_METERS = 6;
const TICK_SECONDS = 0.05;
const COMFORTABLE_BRAKE = 2;
const EMERGENCY_BRAKE = 9;
const BASE_ACCELERATION = 1.5;

export function fullSpeedRadius(cruise: number): number {
  return (cruise / 2.39) ** (1 / 0.367);
}

export function speedLimits(
  lane: ReturnType<typeof sampleLane>,
  cruise: number,
) {
  const { length, stations, headings } = lane;
  const cap = (radius: number) =>
    Math.min(cruise, Math.max(4, 2.39 * radius ** 0.367));
  const headingAt = (station: number) => {
    let low = 0;
    let high = headings.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (station >= stations[middle]) low = middle;
      else high = middle - 1;
    }
    return headings[low];
  };
  if (length < 9) {
    const first = headingAt(0);
    const middle = headingAt(length / 2);
    const last = headingAt(length);
    const whole = Math.abs(wrap(last - first));
    const a = wrap(middle - first);
    const b = wrap(last - middle);
    let radius =
      whole < 0.05 ? Infinity : Math.max(length, WINDOW_METERS) / whole;
    if (a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) >= 0.05) {
      radius = Math.min(
        radius,
        Math.max(length / 2, WINDOW_METERS) /
          Math.max(Math.abs(a), Math.abs(b)),
      );
    }
    return [cap(radius)];
  }
  const limits = Array<number>(Math.ceil(length / BIN_METERS)).fill(cruise);
  const applyWindow = (start: number) => {
    const turn = Math.abs(
      wrap(headingAt(start + WINDOW_METERS) - headingAt(start)),
    );
    if (turn < 0.001) return;
    const limit = cap(WINDOW_METERS / turn);
    const end = Math.min(
      limits.length,
      Math.ceil((start + WINDOW_METERS) / BIN_METERS),
    );
    for (let index = Math.floor(start / BIN_METERS); index < end; index++) {
      limits[index] = Math.min(limits[index], limit);
    }
  };
  for (let start = 0; start + WINDOW_METERS <= length; start += BIN_METERS)
    applyWindow(start);
  applyWindow(length - WINDOW_METERS);
  const minimum = Math.min(...limits);
  return Math.max(...limits) - minimum < 0.05 ? [minimum] : limits;
}

export function traverse(
  length: number,
  limits: number[],
  cruise: number,
  approach: number,
  departure: number,
) {
  const checkpoints = limits
    .map((speed, index) => ({ speed, station: index * BIN_METERS }))
    .filter(({ speed }) => speed < cruise);
  const finish = length + departure;
  let station = -approach;
  let time = 0;
  let speed = cruise;
  let entryTime = 0;
  let exitTime = 0;
  let entrySpeed = cruise;
  let exitSpeed = cruise;
  let minimumSpeed = cruise;
  let brakingAt: number | null = null;
  let checkpoint = 0;

  while (station < finish) {
    const target =
      station < 0 || station >= length
        ? cruise
        : limits[Math.min(limits.length - 1, Math.floor(station / BIN_METERS))];
    let acceleration = BASE_ACCELERATION * (1 - (speed / target) ** 4);
    if (acceleration > 0) {
      const launchGain =
        1 +
        (Math.max(1, (2 - 0.12 * speed) / BASE_ACCELERATION) - 1) *
          Math.min(1, speed / 0.6);
      acceleration *= launchGain;
    }
    acceleration = Math.max(acceleration, -EMERGENCY_BRAKE);
    const horizon = Math.min(90, (speed * speed) / (2 * COMFORTABLE_BRAKE));
    while (
      checkpoint < checkpoints.length &&
      checkpoints[checkpoint].station <= station + 0.01
    )
      checkpoint++;
    for (let i = checkpoint; i < checkpoints.length; i++) {
      const ahead = checkpoints[i];
      const distance = ahead.station - station;
      if (distance >= horizon) break;
      if (ahead.speed >= speed) continue;
      const needed = (ahead.speed ** 2 - speed ** 2) / (2 * distance);
      if (needed < -COMFORTABLE_BRAKE)
        acceleration = Math.min(
          acceleration,
          Math.max(needed, -EMERGENCY_BRAKE),
        );
    }

    const dt = Math.min(
      TICK_SECONDS,
      acceleration < 0 ? -speed / acceleration : Infinity,
    );
    const next = station + dt * (speed + 0.5 * acceleration * dt);
    const nextSpeed = speed + acceleration * dt;
    const crossAt = (position: number) => {
      const velocity = Math.sqrt(
        Math.max(0, speed * speed + 2 * acceleration * (position - station)),
      );
      return {
        time: time + (2 * (position - station)) / (speed + velocity),
        velocity,
      };
    };
    if (brakingAt === null && acceleration < -1e-6) brakingAt = station;
    if (station < 0 && next >= 0) {
      const crossing = crossAt(0);
      entryTime = crossing.time;
      entrySpeed = crossing.velocity;
      minimumSpeed = Math.min(minimumSpeed, entrySpeed);
    }
    if (station < length && next >= length) {
      const crossing = crossAt(length);
      exitTime = crossing.time;
      exitSpeed = crossing.velocity;
      minimumSpeed = Math.min(minimumSpeed, exitSpeed);
    } else if (next >= 0 && next < length) {
      minimumSpeed = Math.min(minimumSpeed, nextSpeed);
    }
    if (next >= finish) {
      const crossing = crossAt(finish);
      return {
        corridorSeconds: crossing.time,
        routeSeconds: exitTime - entryTime,
        delaySeconds: crossing.time - (approach + length + departure) / cruise,
        entrySpeed,
        minimumSpeed,
        exitSpeed,
        finalSpeed: crossing.velocity,
        brakingAt,
      };
    }
    time += TICK_SECONDS;
    station = next;
    speed = nextSpeed;
  }
  throw new Error("Traversal ended without crossing the finish.");
}
