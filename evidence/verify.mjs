// Independent re-derivation of every recorded actual stroke and dock clock.
// Deliberately does NOT import src/ — the constants and recurrence are restated
// here from the bench rules so the ledger can be checked against the app.
//
//   loop width 2, rail from -2 to 5
//   windows: [0,2] field +1, [3,5] field -1 (Right opposed)
//   linked flux F(x) = overlap(x,[0,2]) + right * overlap(x,[3,5])
//   one clock:  L*(I1-I0) + R*(I0+I1)/2 = -(F1-F0),  L = 1.5
//   equivalently the current update I1 = ((L-R/2)*I0 + (F0-F1))/(L+R/2)
//   mean current = (I0+I1)/2, heat = R*mean^2
//   stored change = L*(I1^2-I0^2)/2, magnetic work = (F0-F1)*mean
//   dock clock: zero displacement, same recurrence from the sealed current.

import {readFileSync} from 'node:fs';

const L = 1.5;
const START = -2, EXIT = 5, WIDTH = 2;
const WINDOWS = {opposed: [[0, 2, 1], [3, 5, -1]], aligned: [[0, 2, 1], [3, 5, 1]]};

const overlap = (x, lo, hi) => Math.max(0, Math.min(x + WIDTH, hi) - Math.max(x, lo));
const flux = (key, x) => WINDOWS[key].reduce((sum, [lo, hi, sign]) => sum + sign * overlap(x, lo, hi), 0);

function step(key, from, before, move, R) {
  const to = from + move;
  const f0 = flux(key, from), f1 = flux(key, to);
  const after = (L * before - R * before / 2 - (f1 - f0)) / (L + R / 2);
  const mean = (before + after) / 2;
  return {from, to, flux: f1, emf: f0 - f1, before, after, mean,
    heat: R * mean * mean, stored: L * (after * after - before * before) / 2,
    work: (f0 - f1) * mean, equation: L * (after - before) + R * (before + after) / 2 + (f1 - f0)};
}

const close = (a, b) => Math.abs(a - b) < 1e-9;
const fieldOf = csv => csv.split('\n')[1].split(',')[1];
const rowsOf = csv => csv.trim().split('\n').slice(1).map(line => line.split(','));

function checkRail(path, R, expectEnd = EXIT) {
  const csv = readFileSync(path, 'utf8');
  const key = fieldOf(csv);
  const rows = rowsOf(csv);
  let before = 0, position = START, peak = 0, ok = true;
  console.log(`\n${path} (${key}, R=${R})`);
  for (const [i, cells] of rows.entries()) {
    const [, , clock, from, to, move, res, fluxCell, emfCell, bCell, mCell, aCell, hCell, sCell, wCell] = cells;
    const expected = step(key, Number(from), before, Number(move), Number(res));
    const matches = close(Number(bCell), expected.before) && close(Number(aCell), expected.after)
      && close(Number(mCell), expected.mean) && close(Number(hCell), expected.heat)
      && close(Number(sCell), expected.stored) && close(Number(wCell), expected.work)
      && close(Number(fluxCell), expected.flux) && close(Number(emfCell), expected.emf)
      && close(expected.equation, 0) && close(expected.heat + expected.stored, expected.work)
      && Number(from) === position && Number(to) === position + Number(move);
    ok &&= matches; peak = Math.max(peak, expected.heat);
    before = expected.after; position = expected.to;
    console.log(`  clock ${clock}: ${from}->${to} I ${expected.before.toFixed(9)}->${expected.after.toFixed(9)}`
      + ` mean ${expected.mean.toFixed(9)} heat ${expected.heat.toFixed(9)}`
      + ` dStored ${expected.stored.toFixed(9)} work ${expected.work.toFixed(9)}`
      + ` | L dI + R mean + dF = ${expected.equation.toFixed(3)} | ${matches ? 'OK' : 'MISMATCH'}`);
  }
  console.log(`  peak heat ${peak.toFixed(9)}  exit current ${before.toFixed(9)}  end x=${position}  ${ok && position === expectEnd ? 'PASS' : 'FAIL'}`);
  return {key, before, peak, ok: ok && position === expectEnd};
}

function checkDock(path, sealed, R, expectedReads) {
  const csv = readFileSync(path, 'utf8');
  const cells = csv.trim().split('\n').slice(1).map(line => line.split(','));
  let current = sealed, ok = true;
  console.log(`\n${path} (R=${R}, sealed ${sealed.toFixed(9)})`);
  for (const [i, row] of cells.entries()) {
    const [, , clock, rCell, bCell, mCell, aCell, within] = row;
    if (!rCell) { console.log(`  clock ${clock}: covered, no actual reading (row stays empty)`); continue; }
    const expected = step('opposed', EXIT, current, 0, Number(rCell));
    const band = Math.abs(expected.mean) >= 0.075 && Math.abs(expected.mean) <= 0.25;
    const matches = close(Number(bCell), expected.before) && close(Number(mCell), expected.mean)
      && close(Number(aCell), expected.after) && Number(within) === Number(band)
      && close(expected.heat + expected.stored, expected.work);
    ok &&= matches; current = expected.after;
    console.log(`  clock ${clock}: I ${expected.before.toFixed(9)}->${expected.after.toFixed(9)}`
      + ` mean ${expected.mean.toFixed(9)} |mean| ${Math.abs(expected.mean).toFixed(9)}`
      + ` band ${band ? 'inside' : 'outside'} recorded ${within} | ${matches ? 'OK' : 'MISMATCH'}`);
  }
  return ok;
}

const base = new URL('.', import.meta.url).pathname;
console.log('INDEPENDENT PHYSICS RE-DERIVATION');
const fast = checkRail(`${base}fast/fast-strokes.csv`, 1);
const low = checkRail(`${base}low/low-strokes.csv`, 3);
const opposed = checkRail(`${base}compare/opposed-x2-strokes.csv`, 2, 2);
const aligned = checkRail(`${base}compare/aligned-x2-strokes.csv`, 2, 2);
const refusal = checkRail(`${base}refusal/three-clock-refusal.csv`, 2, -1);
const dockSlow = checkDock(`${base}docks/slow-readings.csv`, fast.before, 1);
const dockFast = checkDock(`${base}docks/fast-readings.csv`, fast.before, 2);
const dockCover = checkDock(`${base}docks/cover-readings.csv`, fast.before, 1);
console.log('\ncomparison: same geometry and first stroke, different right field');
console.log(`  opposed at x=2 flux ${flux('opposed', 2)}, aligned at x=2 flux ${flux('aligned', 2)}`);
console.log(`\nVERDICT rails ${fast.ok && low.ok && opposed.ok && aligned.ok && refusal.ok ? 'PASS' : 'FAIL'}`
  + ` docks ${dockSlow && dockFast && dockCover ? 'PASS' : 'FAIL'}`);
process.exitCode = fast.ok && low.ok && opposed.ok && aligned.ok && refusal.ok && dockSlow && dockFast && dockCover ? 0 : 1;
