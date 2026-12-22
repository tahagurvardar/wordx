import { GAME_CONFIG } from "../config/game";

// Pure policy for which content pack serves which UTC day. Imports no word data, so it is
// safe to load anywhere. Only an explicit approval plus a UTC-midnight activation can put a
// pack in production; the isolated preview is honoured only when the caller passes one in.
export type PackApproval = "approved" | "pending-human-review";

export interface PackPolicy {
  version: string;
  kind: "daily" | "practice";
  approval: PackApproval;
  /** ISO instant at 00:00:00.000Z. null means the pack is not scheduled. */
  activationUTC: string | null;
}

export interface ContentPreview {
  versions: readonly string[];
  /** UTC date key (YYYY-MM-DD) from which a previewed pack replaces the live one. */
  from: string;
}

export const PACK_POLICIES: readonly PackPolicy[] = [
  { version: "daily-v1", kind: "daily", approval: "approved", activationUTC: "2026-01-01T00:00:00.000Z" },
  { version: "daily-v2", kind: "daily", approval: "pending-human-review", activationUTC: null },
  { version: "fixtures-v1", kind: "practice", approval: "approved", activationUTC: "2026-01-01T00:00:00.000Z" },
  { version: "practice-v2", kind: "practice", approval: "pending-human-review", activationUTC: null },
];

export interface DailyPackResolution {
  version: string;
  /** Date key where this pack's permutation cycle 0 starts. */
  cycleEpoch: string;
  preview: boolean;
}

const UTC_MIDNIGHT = /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function policyFor(version: string): PackPolicy | undefined {
  return PACK_POLICIES.find((policy) => policy.version === version);
}

export function isPreviewDate(value: string): boolean {
  const instant = new Date(`${value}T00:00:00.000Z`);
  return DATE_KEY.test(value) && Number.isFinite(instant.getTime()) && instant.toISOString().slice(0, 10) === value;
}

function liveActivation(policy: PackPolicy): number | null {
  if (policy.approval !== "approved" || !policy.activationUTC) return null;
  if (!UTC_MIDNIGHT.test(policy.activationUTC) || !isPreviewDate(policy.activationUTC.slice(0, 10))) {
    throw new Error(`Pack ${policy.version} needs a UTC-midnight activation.`);
  }
  return Date.parse(policy.activationUTC);
}

function resolve(kind: PackPolicy["kind"], date: Date, preview?: ContentPreview | null) {
  const time = date.getTime();
  if (Number.isNaN(time)) throw new Error("Invalid clock value.");
  if (preview && isPreviewDate(preview.from) && time >= Date.parse(`${preview.from}T00:00:00.000Z`)) {
    const previewed = PACK_POLICIES.find((policy) => policy.kind === kind && preview.versions.includes(policy.version));
    if (previewed) return { version: previewed.version, activation: preview.from, preview: true };
  }
  const live = PACK_POLICIES.flatMap((policy) => {
    const at = policy.kind === kind ? liveActivation(policy) : null;
    return at !== null && at <= time ? [{ policy, at }] : [];
  }).sort((left, right) => right.at - left.at)[0];
  if (!live) throw new Error(`No ${kind} pack is active for this date.`);
  return { version: live.policy.version, activation: new Date(live.at).toISOString().slice(0, 10), preview: false };
}

/** The Daily pack for a UTC day. A day never moves between packs once it has passed. */
export function resolveDailyPack(date: Date, preview?: ContentPreview | null): DailyPackResolution {
  const { version, activation, preview: previewed } = resolve("daily", date, preview);
  return { version, cycleEpoch: activation, preview: previewed };
}

/** The practice pool for new Classic and Quick Rush sessions started at `now`. */
export function resolvePracticePack(now: Date, preview?: ContentPreview | null): string {
  return resolve("practice", now, preview).version;
}

/** Whether a pack's words may be served at all: live for `date`, or the explicit preview. */
export function isPackServable(version: string, date: Date, preview?: ContentPreview | null): boolean {
  const policy = policyFor(version);
  if (!policy) return false;
  if (preview?.versions.includes(version) && isPreviewDate(preview.from) &&
      date.getTime() >= Date.parse(`${preview.from}T00:00:00.000Z`)) return true;
  const at = liveActivation(policy);
  return at !== null && at <= date.getTime();
}

/** Selection settings for one UTC day: the resolved pack, its own cycle epoch, and the shared challenge numbering. */
export function dailySelectionConfig(date: Date, preview?: ContentPreview | null) {
  const pack = resolveDailyPack(date, preview);
  return {
    ...GAME_CONFIG.daily,
    contentVersion: pack.version,
    challengeEpoch: pack.cycleEpoch,
    numberingEpoch: GAME_CONFIG.daily.challengeEpoch as string,
  };
}
