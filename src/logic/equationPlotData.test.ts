import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_EQUATION_TIME_RANGE,
  MAX_DETECTED_SINGULARITIES,
  MAX_EQUATION_PLOT_POINTS,
  evaluateEquationAtTime,
  generateEquationPlotData,
} from './equationPlotData.ts';
import { parseExpression } from './expressionParser.ts';

function assertStrictlyAscending(points: ReadonlyArray<{ time: number; value: number | null }>): void {
  for (let i = 1; i < points.length; i++) {
    assert.ok(
      points[i]!.time > points[i - 1]!.time,
      `Expected points[${i}].time (${points[i]!.time}) > points[${i - 1}].time (${points[i - 1]!.time})`,
    );
  }
}

describe('Equation plot data generation', () => {
  it('generates strictly ordered finite samples matching AST evaluation', () => {
    const parsed = parseExpression('3sin(4πt + π/4) + 1');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plot = generateEquationPlotData(parsed.expression, DEFAULT_EQUATION_TIME_RANGE, 201);
    assert.equal(plot.totalPointCount, 201);
    assert.equal(plot.validPointCount, 201);
    assert.equal(plot.invalidPointCount, 0);
    assert.equal(plot.resolutionLimited, false);
    assert.equal(plot.hasSingularities, false);
    assert.equal(plot.singularityCount, 0);
    assert.equal(plot.singularityLimitReached, false);
    assert.equal(plot.points[0]!.time, -2);
    assert.equal(plot.points[200]!.time, 2);

    for (let i = 0; i < plot.points.length; i++) {
      const pt = plot.points[i]!;
      assert.ok(pt.value !== null && Number.isFinite(pt.value));
      const direct = evaluateEquationAtTime(parsed.expression, pt.time);
      assert.equal(direct.ok, true);
      if (direct.ok) {
        assert.equal(pt.value, direct.value);
      }
    }
    assertStrictlyAscending(plot.points);
  });

  it('stores undefined domain points as null gaps without crashing', () => {
    const parsed = parseExpression('sqrt(t)');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plot = generateEquationPlotData(parsed.expression, { startTime: -2, endTime: 2 }, 5);
    assert.equal(plot.totalPointCount, 5);
    assert.equal(plot.invalidPointCount, 2); // t = -2, -1
    assert.equal(plot.validPointCount, 3);   // t = 0, 1, 2
    assert.equal(plot.points[0]!.value, null);
    assert.equal(plot.points[1]!.value, null);
    assert.equal(plot.points[2]!.value, 0);
    assert.equal(plot.points[3]!.value, 1);
    assert.ok(Math.abs(plot.points[4]!.value! - Math.sqrt(2)) < 1e-12);
    assertStrictlyAscending(plot.points);
  });

  it('handles division by zero gaps safely inside an interval', () => {
    const parsed = parseExpression('1/t');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plot = generateEquationPlotData(parsed.expression, { startTime: -1, endTime: 1 }, 3);
    assert.equal(plot.points[0]!.value, -1);
    assert.equal(plot.points[1]!.value, null);
    assert.equal(plot.points[2]!.value, 1);
    assert.equal(plot.validPointCount, 2);
    assert.equal(plot.invalidPointCount, 1);
    assert.equal(plot.hasSingularities, true);
    assert.equal(plot.singularityCount, 1);
    assert.equal(plot.singularities[0]!.time, 0);
    assertStrictlyAscending(plot.points);
  });

  it('caps point count at MAX_EQUATION_PLOT_POINTS and sets resolutionLimited metadata', () => {
    const parsed = parseExpression('sinc(2t)');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plot = generateEquationPlotData(parsed.expression, DEFAULT_EQUATION_TIME_RANGE, 5000);
    assert.equal(plot.totalPointCount, MAX_EQUATION_PLOT_POINTS);
    assert.equal(plot.requestedPointCount, 5000);
    assert.equal(plot.resolutionLimited, true);
  });

  it('throws RangeError for invalid time ranges or invalid point counts', () => {
    const parsed = parseExpression('t^2');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.throws(() => generateEquationPlotData(parsed.expression, { startTime: 2, endTime: 1 }, 10), RangeError);
    assert.throws(() => generateEquationPlotData(parsed.expression, { startTime: Number.NaN, endTime: 1 }, 10), RangeError);
    assert.throws(() => generateEquationPlotData(parsed.expression, { startTime: -1, endTime: 1 }, 1), RangeError);
    assert.throws(() => generateEquationPlotData(parsed.expression, { startTime: -1, endTime: 1 }, 10.5), RangeError);
  });
});

describe('Off-grid singularities and vertical asymptote handling', () => {
  it('breaks 1/(t-1) at off-grid pole t = 1 on [-2, 2] with 800 points without altering direct evaluation', () => {
    const parsed = parseExpression('1/(t-1)');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plot = generateEquationPlotData(parsed.expression, DEFAULT_EQUATION_TIME_RANGE, 800);
    assert.equal(plot.hasSingularities, true);
    assert.equal(plot.singularityCount, 1);
    assert.ok(Math.abs(plot.singularities[0]!.time - 1) < 1e-12);
    assert.equal(plot.singularities[0]!.kind, 'division-pole');
    assert.equal(plot.singularityLimitReached, false);
    assertStrictlyAscending(plot.points);

    const polePoint = plot.points.find((pt) => Math.abs(pt.time - 1) < 1e-12);
    assert.ok(polePoint !== undefined);
    assert.equal(polePoint.value, null);

    // Ensure no finite adjacent pair jumps across t = 1.
    for (let i = 1; i < plot.points.length; i++) {
      const prev = plot.points[i - 1]!;
      const curr = plot.points[i]!;
      if (prev.value !== null && curr.value !== null) {
        assert.ok(!(prev.time < 1 && curr.time > 1));
      }
    }

    // Direct evaluation must remain untouched.
    const directPole = evaluateEquationAtTime(parsed.expression, 1);
    assert.equal(directPole.ok, false);
    const directValid = evaluateEquationAtTime(parsed.expression, 0.9987484355444305);
    assert.equal(directValid.ok, true);
    if (directValid.ok) {
      assert.ok(Math.abs(directValid.value - 1 / (0.9987484355444305 - 1)) < 1e-9);
    }
  });

  it('breaks tan(πt) at all four off-grid asymptotes across [-2, 2] with 800 points', () => {
    const parsed = parseExpression('tan(πt)');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plot = generateEquationPlotData(parsed.expression, DEFAULT_EQUATION_TIME_RANGE, 800);
    const expectedAsymptotes = [-1.5, -0.5, 0.5, 1.5];
    assert.equal(plot.hasSingularities, true);
    assert.equal(plot.singularityCount, expectedAsymptotes.length);
    assertStrictlyAscending(plot.points);

    for (let idx = 0; idx < expectedAsymptotes.length; idx++) {
      const expected = expectedAsymptotes[idx]!;
      assert.ok(Math.abs(plot.singularities[idx]!.time - expected) < 1e-12);
      assert.equal(plot.singularities[idx]!.kind, 'tan-asymptote');

      const gap = plot.points.find((pt) => Math.abs(pt.time - expected) < 1e-12);
      assert.ok(gap !== undefined);
      assert.equal(gap.value, null);

      for (let i = 1; i < plot.points.length; i++) {
        const prev = plot.points[i - 1]!;
        const curr = plot.points[i]!;
        if (prev.value !== null && curr.value !== null) {
          assert.ok(!(prev.time < expected && curr.time > expected));
        }
      }
    }
  });

  it('does not duplicate points when an asymptote or pole falls exactly on a grid point', () => {
    const parsed = parseExpression('1/(t-1)');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    // Grid points: -2, -1, 0, 1, 2 (t = 1 is exactly on-grid).
    const plot = generateEquationPlotData(parsed.expression, { startTime: -2, endTime: 2 }, 5);
    assert.equal(plot.totalPointCount, 5);
    assert.equal(plot.singularityCount, 1);
    assert.equal(plot.points[3]!.time, 1);
    assert.equal(plot.points[3]!.value, null);
    assertStrictlyAscending(plot.points);
  });

  it('handles multiple tangent asymptotes inside a compact interval', () => {
    const parsed = parseExpression('tan(2πt)');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plot = generateEquationPlotData(parsed.expression, { startTime: -1, endTime: 1 }, 400);
    const expected = [-0.75, -0.25, 0.25, 0.75];
    assert.equal(plot.singularityCount, expected.length);
    for (let i = 0; i < expected.length; i++) {
      assert.ok(Math.abs(plot.singularities[i]!.time - expected[i]!) < 1e-12);
    }
    assertStrictlyAscending(plot.points);
  });

  it('detects negative-power affine poles like t^-2', () => {
    const parsed = parseExpression('t^-2');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plot = generateEquationPlotData(parsed.expression, { startTime: -2, endTime: 2 }, 800);
    assert.equal(plot.hasSingularities, true);
    assert.equal(plot.singularityCount, 1);
    assert.ok(Math.abs(plot.singularities[0]!.time - 0) < 1e-12);
    assert.equal(plot.singularities[0]!.kind, 'division-pole');
    assertStrictlyAscending(plot.points);
  });

  it('never inserts false gaps on steep continuous exponentials or zero-crossing polynomials', () => {
    for (const expr of ['2exp(-t)', 'exp(5t)', 't^2 + 3t + 1', '(t^2 - 1)/(t^2 + 1)']) {
      const parsed = parseExpression(expr);
      assert.equal(parsed.ok, true, `Failed to parse ${expr}`);
      if (!parsed.ok) continue;

      const plot = generateEquationPlotData(parsed.expression, DEFAULT_EQUATION_TIME_RANGE, 800);
      assert.equal(plot.hasSingularities, false, `Unexpected singularity in ${expr}`);
      assert.equal(plot.singularityCount, 0, `Unexpected singularity count in ${expr}`);
      assert.equal(plot.invalidPointCount, 0, `Unexpected null gap in ${expr}`);
      assert.equal(plot.validPointCount, 800, `Unexpected valid count in ${expr}`);
      assertStrictlyAscending(plot.points);
    }
  });

  it('detects non-affine poles via bounded numerical fallback', () => {
    const parsed = parseExpression('1/(t^2 - 1)');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plot = generateEquationPlotData(parsed.expression, { startTime: -2, endTime: 2 }, 800);
    assert.equal(plot.hasSingularities, true);
    assert.equal(plot.singularityCount, 2);
    assert.ok(Math.abs(plot.singularities[0]!.time - -1) < 0.01);
    assert.ok(Math.abs(plot.singularities[1]!.time - 1) < 0.01);
    assert.equal(plot.singularities[0]!.kind, 'numerical-pole');
    assert.equal(plot.singularities[1]!.kind, 'numerical-pole');
    assertStrictlyAscending(plot.points);
  });

  it('caps detected singularities on high-frequency tangent plots and flags singularityLimitReached', () => {
    const parsed = parseExpression('tan(1000πt)');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const plot = generateEquationPlotData(parsed.expression, DEFAULT_EQUATION_TIME_RANGE, 800);
    assert.equal(plot.hasSingularities, true);
    assert.equal(plot.singularityCount, MAX_DETECTED_SINGULARITIES);
    assert.equal(plot.singularityLimitReached, true);
    assertStrictlyAscending(plot.points);
  });
});
