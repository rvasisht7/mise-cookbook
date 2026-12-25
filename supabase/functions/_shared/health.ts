// Cleans up what the iPhone Shortcut sends. Shortcuts can send numbers as text ("8,234",
// "512 kcal", "82.3 kg"), so this is forgiving about format and strict about ranges.

export interface HealthDay { date: string; steps?: number; activeKcal?: number; restingKcal?: number; exerciseMin?: number; weightLb?: number; weightDate?: string }

const KJ_PER_KCAL = 4.184;
const LB_PER_KG = 2.20462;

function num(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v !== 'string') return undefined;
  const m = v.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : undefined;
}

/** Accepts "2026-12-24", or anything Date can read ("Dec 24, 2026", ISO with time). */
function day(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v.trim()) return undefined;
  const s = v.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const t = Date.parse(s);
  if (Number.isNaN(t)) return undefined;
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const inRange = (v: number | undefined, lo: number, hi: number) => (v !== undefined && v >= lo && v <= hi ? v : undefined);

export function cleanHealthDay(body: Record<string, unknown>, now = new Date()): HealthDay | string {
  const date = day(body.date);
  if (!date) return 'Send today’s date as yyyy-MM-dd in the "date" field.';
  const diff = (Date.parse(date + 'T12:00:00Z') - now.getTime()) / 86_400_000;
  if (diff > 2 || diff < -8) return 'That date is too far from today.';

  const kj = (v: unknown) => /kj/i.test(String(v ?? '')) || /kj/i.test(String(body.energyUnit ?? ''));
  const energy = (v: unknown) => { const n = num(v); return n === undefined ? undefined : Math.round(kj(v) ? n / KJ_PER_KCAL : n); };

  const out: HealthDay = { date };
  const steps = inRange(num(body.steps), 0, 150_000);
  if (steps !== undefined) out.steps = Math.round(steps);
  const active = inRange(energy(body.activeKcal ?? body.active), 0, 12_000);
  if (active !== undefined) out.activeKcal = active;
  const resting = inRange(energy(body.restingKcal ?? body.resting), 0, 6_000);
  if (resting !== undefined) out.restingKcal = resting;
  const exercise = inRange(num(body.exerciseMin ?? body.exercise), 0, 1_440);
  if (exercise !== undefined) out.exerciseMin = Math.round(exercise);

  const w = num(body.weight ?? body.weightLb);
  if (w !== undefined) {
    const isKg = /kg/i.test(String(body.weight ?? '')) || /kg/i.test(String(body.weightUnit ?? ''));
    const lb = inRange(isKg ? w * LB_PER_KG : w, 50, 900);
    if (lb !== undefined) {
      out.weightLb = Math.round(lb * 10) / 10;
      const wd = day(body.weightDate);
      if (wd) out.weightDate = wd;
    }
  }
  if (Object.keys(out).length === 1) return 'Nothing to save: no steps, calories or weight came through. Check the Shortcut’s fields.';
  return out;
}
