import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_AST_NODES,
  MAX_EXPRESSION_LENGTH,
  MAX_PARSER_NESTING_DEPTH,
  analyzeExpression,
  evaluateExpression,
  evaluateExpressionAtTime,
  parseExpression,
} from './expressionParser.ts';

function assertCloseTo(actual: number, expected: number, tolerance = 1e-10): void {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected} (diff: ${diff})`,
  );
}

describe('Expression parser syntax, precedence, and implicit multiplication', () => {
  it('parses arithmetic with correct precedence, parentheses, unary signs, and right-associative powers', () => {
    const arith = evaluateExpressionAtTime('2 + 3 * 4 - 6 / 2', 0);
    assert.equal(arith.ok, true);
    if (arith.ok) assertCloseTo(arith.value, 11);

    const grouped = evaluateExpressionAtTime('(2 + 3) * (4 - 1)', 0);
    assert.equal(grouped.ok, true);
    if (grouped.ok) assertCloseTo(grouped.value, 15);

    // Unary minus binds looser than exponentiation: -t^2 = -(t^2)
    const negPow = evaluateExpressionAtTime('-t^2', 3);
    assert.equal(negPow.ok, true);
    if (negPow.ok) assertCloseTo(negPow.value, -9);

    const groupedNegPow = evaluateExpressionAtTime('(-t)^2', 3);
    assert.equal(groupedNegPow.ok, true);
    if (groupedNegPow.ok) assertCloseTo(groupedNegPow.value, 9);

    // Right-associative exponentiation: 2^3^2 = 2^(3^2) = 512
    const rightAssoc = evaluateExpressionAtTime('2^3^2', 0);
    assert.equal(rightAssoc.ok, true);
    if (rightAssoc.ok) assertCloseTo(rightAssoc.value, 512);

    // Unary exponent in power: e^-t
    const expNeg = evaluateExpressionAtTime('e^-t', 1);
    assert.equal(expNeg.ok, true);
    if (expNeg.ok) assertCloseTo(expNeg.value, Math.exp(-1));

    // Leading unary +
    const unaryPlus = evaluateExpressionAtTime('+t + 1', 2);
    assert.equal(unaryPlus.ok, true);
    if (unaryPlus.ok) assertCloseTo(unaryPlus.value, 3);
  });

  it('supports implicit multiplication, pi/π/e constants, and optional x(t) = prefix', () => {
    const withPrefix = parseExpression('x(t) = 3sin(4πt + π/4) + 1');
    assert.equal(withPrefix.ok, true);
    if (withPrefix.ok) {
      assert.equal(withPrefix.expression.lhsLabel, 'x(t)');
      const val = evaluateExpression(withPrefix.expression, 0);
      assert.equal(val.ok, true);
      if (val.ok) assertCloseTo(val.value, 3 * Math.sin(Math.PI / 4) + 1);
    }

    for (const [expr, t, expected] of [
      ['3t', 2, 6],
      ['3*t', 2, 6],
      ['2*pi', 0, 2 * Math.PI],
      ['4πt', 0.5, 2 * Math.PI],
      ['3sin(t)', Math.PI / 2, 3],
      ['2(t+1)', 3, 8],
      ['2exp(-t)', 0, 2],
      ['(t+1)(t-1)', 3, 8],
    ] as const) {
      const res = evaluateExpressionAtTime(expr, t);
      assert.equal(res.ok, true, `Expected "${expr}" to evaluate successfully`);
      if (res.ok) assertCloseTo(res.value, expected);
    }
  });

  it('rejects invalid syntax, unknown functions/variables, and enforces safety limits', () => {
    assert.equal(parseExpression('').ok, false);
    assert.equal(parseExpression('x(t) =   ').ok, false);
    assert.equal(parseExpression('foo(t)').ok, false);
    assert.equal(parseExpression('sin(t) + y').ok, false);
    assert.equal(parseExpression('sin(t').ok, false);
    assert.equal(parseExpression('sin(t))').ok, false);
    assert.equal(parseExpression('sin()').ok, false);
    assert.equal(parseExpression('()').ok, false);
    assert.equal(parseExpression('2 + * 3').ok, false);
    assert.equal(parseExpression('2 @ t').ok, false);

    // Input length limit
    const tooLong = 't+'.repeat(Math.ceil(MAX_EXPRESSION_LENGTH / 2) + 5) + '1';
    const lenResult = parseExpression(tooLong);
    assert.equal(lenResult.ok, false);
    if (!lenResult.ok) assert.equal(lenResult.error.code, 'INPUT_TOO_LONG');

    // Nesting depth limit
    const deep = '('.repeat(MAX_PARSER_NESTING_DEPTH + 4) + 't' + ')'.repeat(MAX_PARSER_NESTING_DEPTH + 4);
    const depthResult = parseExpression(deep);
    assert.equal(depthResult.ok, false);
    if (!depthResult.ok) assert.equal(depthResult.error.code, 'MAX_DEPTH_EXCEEDED');

    // Sanity check token/AST bound constants are positive integers
    assert.ok(MAX_AST_NODES > 0);
  });
});

describe('Expression evaluation functions, domains, and overflow protection', () => {
  it('evaluates trigonometric, exponential, log, ln, sqrt, abs, polynomial, and normalized sinc accurately', () => {
    const cases: Array<[string, number, number]> = [
      ['sin(π/2)', 0, 1],
      ['cos(π)', 0, -1],
      ['tan(π/4)', 0, 1],
      ['2exp(-t)', 1, 2 * Math.exp(-1)],
      ['log(100)', 0, 2],
      ['ln(e)', 0, 1],
      ['sqrt(t)', 9, 3],
      ['abs(t)', -4.5, 4.5],
      ['t^2 + 3t + 1', -2, -1],
      ['sinc(2t)', 0, 1],
      ['sinc(2t)', 0.25, Math.sin(Math.PI * 0.5) / (Math.PI * 0.5)],
      ['sinc(2t)', 0.5, 0],
      ['sinc(t)', 1e-6, 1],
    ];
    for (const [expr, t, expected] of cases) {
      const res = evaluateExpressionAtTime(expr, t);
      assert.equal(res.ok, true, `Failed for ${expr} at t=${t}`);
      if (res.ok) assertCloseTo(res.value, expected, 1e-9);
    }
  });

  it('returns structured errors for division by zero, invalid domains, and non-finite outputs', () => {
    const divZero = evaluateExpressionAtTime('1/t', 0);
    assert.equal(divZero.ok, false);
    if (!divZero.ok) assert.equal(divZero.error.code, 'DIVISION_BY_ZERO');

    const badSqrt = evaluateExpressionAtTime('sqrt(t)', -1);
    assert.equal(badSqrt.ok, false);
    if (!badSqrt.ok) assert.equal(badSqrt.error.code, 'DOMAIN_ERROR');

    const badLog = evaluateExpressionAtTime('log(t)', 0);
    assert.equal(badLog.ok, false);
    if (!badLog.ok) assert.equal(badLog.error.code, 'DOMAIN_ERROR');

    const badLn = evaluateExpressionAtTime('ln(t)', -2);
    assert.equal(badLn.ok, false);
    if (!badLn.ok) assert.equal(badLn.error.code, 'DOMAIN_ERROR');

    const tanAsymptote = evaluateExpressionAtTime('tan(t)', Math.PI / 2);
    assert.equal(tanAsymptote.ok, false);
    if (!tanAsymptote.ok) assert.equal(tanAsymptote.error.code, 'DOMAIN_ERROR');

    const negFracPower = evaluateExpressionAtTime('t^0.5', -4);
    assert.equal(negFracPower.ok, false);
    if (!negFracPower.ok) assert.equal(negFracPower.error.code, 'DOMAIN_ERROR');

    const overflow = evaluateExpressionAtTime('exp(t)', 1000);
    assert.equal(overflow.ok, false);
    if (!overflow.ok) assert.equal(overflow.error.code, 'NON_FINITE_RESULT');
  });
});

describe('AST expression analysis and exact sinusoid extraction', () => {
  it('reports variable, functions, constants, operators, and flags accurately', () => {
    const parsed = parseExpression('3sin(4πt + π/4) + 1');
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const analysis = analyzeExpression(parsed.expression);
    assert.equal(analysis.variable, 't');
    assert.deepEqual(analysis.functions, ['sin']);
    assert.deepEqual(analysis.constants, ['π']);
    assert.equal(analysis.hasTrigonometric, true);
    assert.equal(analysis.hasExponential, false);
    assert.equal(analysis.hasPolynomialPower, false);
    assert.ok(analysis.operators.includes('*'));
    assert.ok(analysis.operators.includes('+'));
    assert.ok(analysis.operators.includes('/'));
    assert.ok(analysis.sinusoidParameters !== null);
    assertCloseTo(analysis.sinusoidParameters!.amplitude, 3);
    assertCloseTo(analysis.sinusoidParameters!.frequencyHz, 2);
    assertCloseTo(analysis.sinusoidParameters!.phaseRadians, Math.PI / 4);
    assertCloseTo(analysis.sinusoidParameters!.phaseDegrees, 45);
    assertCloseTo(analysis.sinusoidParameters!.dcOffset, 1);
  });

  it('detects exponential and polynomial powers without falsely claiming sinusoid parameters', () => {
    const expParsed = parseExpression('2exp(-t)');
    assert.equal(expParsed.ok, true);
    if (expParsed.ok) {
      const a = analyzeExpression(expParsed.expression);
      assert.equal(a.hasExponential, true);
      assert.equal(a.hasTrigonometric, false);
      assert.equal(a.sinusoidParameters, null);
    }

    const polyParsed = parseExpression('t^2 + 3t + 1');
    assert.equal(polyParsed.ok, true);
    if (polyParsed.ok) {
      const a = analyzeExpression(polyParsed.expression);
      assert.equal(a.hasPolynomialPower, true);
      assert.equal(a.sinusoidParameters, null);
    }

    // Non-linear argument inside sin() must NOT be misclassified as a pure sinusoid.
    const chirpParsed = parseExpression('sin(t^2)');
    assert.equal(chirpParsed.ok, true);
    if (chirpParsed.ok) {
      const a = analyzeExpression(chirpParsed.expression);
      assert.equal(a.hasTrigonometric, true);
      assert.equal(a.hasPolynomialPower, true);
      assert.equal(a.sinusoidParameters, null);
    }
  });
});
