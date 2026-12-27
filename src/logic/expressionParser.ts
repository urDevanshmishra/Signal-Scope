/**
 * SignalScope Phase 6 Safe Mathematical Expression Parser & Evaluator
 *
 * Pure TypeScript tokenizer, recursive-descent AST parser, evaluator, and
 * structural analyzer. Never uses `eval()`, `Function()`, dynamic code
 * execution, React, DOM, or Chart.js APIs.
 *
 * Supported elements:
 *   - Variable:  t
 *   - Constants: pi, π, e
 *   - Functions: sin, cos, tan, exp, log (base-10), ln (base-e), sqrt, abs, sinc (normalized)
 *   - Operators: +, -, *, /, ^ (right-associative), parentheses, unary +/-
 *   - Implicit multiplication: 3t, 4πt, 3sin(t), 2(t+1), (t+1)(t-1), etc.
 *   - Optional LHS normalization: `x(t) = 3sin(4πt + π/4) + 1`
 */

/** Maximum accepted raw equation length (characters). */
export const MAX_EXPRESSION_LENGTH = 300;

/** Maximum number of tokens produced by the lexer (including implicit `*`). */
export const MAX_TOKEN_COUNT = 128;

/** Maximum parenthesis and call nesting depth allowed by the parser. */
export const MAX_PARSER_NESTING_DEPTH = 32;

/** Maximum number of AST nodes permitted in a parsed expression tree. */
export const MAX_AST_NODES = 256;

export type ExpressionFunctionName =
  | 'sin'
  | 'cos'
  | 'tan'
  | 'exp'
  | 'log'
  | 'ln'
  | 'sqrt'
  | 'abs'
  | 'sinc';

export const SUPPORTED_FUNCTIONS: readonly ExpressionFunctionName[] = [
  'sin',
  'cos',
  'tan',
  'exp',
  'log',
  'ln',
  'sqrt',
  'abs',
  'sinc',
];

export type ExpressionOperator = '+' | '-' | '*' | '/' | '^';

export type ExpressionConstantName = 'pi' | 'e';

export type ExpressionNode =
  | { type: 'number'; value: number; position: number }
  | { type: 'constant'; name: ExpressionConstantName; symbol: 'π' | 'e'; value: number; position: number }
  | { type: 'variable'; name: 't'; position: number }
  | { type: 'unary'; operator: '+' | '-'; operand: ExpressionNode; position: number }
  | { type: 'binary'; operator: ExpressionOperator; left: ExpressionNode; right: ExpressionNode; position: number }
  | { type: 'call'; name: ExpressionFunctionName; argument: ExpressionNode; position: number };

export interface ParsedExpression {
  rawInput: string;
  normalizedExpression: string;
  lhsLabel: string | null;
  root: ExpressionNode;
  nodeCount: number;
  tokenCount: number;
  maxDepth: number;
}

export type ExpressionErrorCode =
  | 'EMPTY_INPUT'
  | 'INPUT_TOO_LONG'
  | 'TOO_MANY_TOKENS'
  | 'TOO_MANY_NODES'
  | 'MAX_DEPTH_EXCEEDED'
  | 'INVALID_CHARACTER'
  | 'INVALID_NUMBER'
  | 'UNKNOWN_FUNCTION'
  | 'UNKNOWN_VARIABLE'
  | 'UNMATCHED_PAREN'
  | 'UNEXPECTED_TOKEN'
  | 'INVALID_TIME'
  | 'DIVISION_BY_ZERO'
  | 'DOMAIN_ERROR'
  | 'NON_FINITE_RESULT';

export interface ExpressionError {
  code: ExpressionErrorCode;
  message: string;
  position: number | null;
}

export type ParseExpressionResult =
  | { ok: true; expression: ParsedExpression }
  | { ok: false; error: ExpressionError };

export type EvaluationResult =
  | { ok: true; value: number }
  | { ok: false; error: ExpressionError };

export interface ExtractedSinusoidParameters {
  kind: 'sine' | 'cosine';
  amplitude: number;
  frequencyHz: number;
  phaseRadians: number;
  phaseDegrees: number;
  dcOffset: number;
}

export interface ExpressionAnalysis {
  variable: 't' | null;
  functions: ExpressionFunctionName[];
  constants: Array<'π' | 'e'>;
  operators: ExpressionOperator[];
  nodeCount: number;
  maxDepth: number;
  complexity: 'simple' | 'moderate' | 'complex';
  hasTrigonometric: boolean;
  hasExponential: boolean;
  hasPolynomialPower: boolean;
  summary: string;
  sinusoidParameters: ExtractedSinusoidParameters | null;
}

type Token =
  | { type: 'number'; value: number; position: number }
  | { type: 'identifier'; value: string; position: number }
  | { type: 'operator'; value: ExpressionOperator; position: number }
  | { type: 'lparen'; position: number }
  | { type: 'rparen'; position: number };

const FUNCTION_SET = new Set<string>(SUPPORTED_FUNCTIONS);
const LHS_PREFIX_PATTERN = /^\s*([a-zA-Z]\s*\(\s*t\s*\)\s*=)/;
const ASYMPTOTE_COS_TOLERANCE = 1e-12;
const SINC_TAYLOR_THRESHOLD = 1e-4;
const RADIANS_TO_DEGREES = 180 / Math.PI;

function isDigit(char: string): boolean {
  return char >= '0' && char <= '9';
}

function isAsciiLetter(char: string): boolean {
  return (char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z');
}

function isWhitespace(char: string): boolean {
  return char === ' ' || char === '\t' || char === '\n' || char === '\r';
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function shouldInsertImplicitMultiply(prev: Token, next: Token): boolean {
  const prevEndsValue =
    prev.type === 'number' ||
    prev.type === 'rparen' ||
    (prev.type === 'identifier' && !FUNCTION_SET.has(prev.value));

  const nextStartsValue =
    next.type === 'lparen' ||
    next.type === 'identifier' ||
    next.type === 'number';

  return prevEndsValue && nextStartsValue;
}

function tokenize(
  rawInput: string,
  startOffset: number,
): { ok: true; tokens: Token[] } | { ok: false; error: ExpressionError } {
  const rawTokens: Token[] = [];
  let index = startOffset;
  const end = rawInput.length;

  while (index < end) {
    const ch = rawInput[index]!;
    if (isWhitespace(ch)) {
      index++;
      continue;
    }

    // Number literal (with optional decimal and scientific notation when followed by digits)
    if (isDigit(ch) || (ch === '.' && index + 1 < end && isDigit(rawInput[index + 1]!))) {
      const start = index;
      let hasDot = false;
      while (index < end) {
        const c = rawInput[index]!;
        if (isDigit(c)) {
          index++;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          index++;
        } else {
          break;
        }
      }

      // Only consume exponent `e`/`E` if followed by optional sign and at least one digit,
      // so expressions like `2exp(-t)` or `2e` tokenize as implicit multiplication.
      if (index < end && (rawInput[index] === 'e' || rawInput[index] === 'E')) {
        let expIdx = index + 1;
        if (expIdx < end && (rawInput[expIdx] === '+' || rawInput[expIdx] === '-')) {
          expIdx++;
        }
        if (expIdx < end && isDigit(rawInput[expIdx]!)) {
          index = expIdx;
          while (index < end && isDigit(rawInput[index]!)) {
            index++;
          }
        }
      }

      const slice = rawInput.slice(start, index);
      const value = Number(slice);
      if (!Number.isFinite(value)) {
        return {
          ok: false,
          error: {
            code: 'INVALID_NUMBER',
            message: `Invalid number "${slice}" at position ${start + 1}.`,
            position: start,
          },
        };
      }
      rawTokens.push({ type: 'number', value, position: start });
      continue;
    }

    // Unicode π constant as its own token so `4πt` splits cleanly.
    if (ch === 'π') {
      rawTokens.push({ type: 'identifier', value: 'π', position: index });
      index++;
      continue;
    }

    // ASCII identifier
    if (isAsciiLetter(ch)) {
      const start = index;
      while (index < end && isAsciiLetter(rawInput[index]!)) {
        index++;
      }
      const value = rawInput.slice(start, index);
      rawTokens.push({ type: 'identifier', value, position: start });
      continue;
    }

    // Operators and parentheses
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      rawTokens.push({ type: 'operator', value: ch, position: index });
      index++;
      continue;
    }
    if (ch === '(') {
      rawTokens.push({ type: 'lparen', position: index });
      index++;
      continue;
    }
    if (ch === ')') {
      rawTokens.push({ type: 'rparen', position: index });
      index++;
      continue;
    }

    return {
      ok: false,
      error: {
        code: 'INVALID_CHARACTER',
        message: `Unexpected character "${ch}" at position ${index + 1}.`,
        position: index,
      },
    };
  }

  // Insert explicit implicit-multiplication tokens while enforcing MAX_TOKEN_COUNT.
  const tokens: Token[] = [];
  for (let i = 0; i < rawTokens.length; i++) {
    const token = rawTokens[i]!;
    if (tokens.length > 0 && shouldInsertImplicitMultiply(tokens[tokens.length - 1]!, token)) {
      tokens.push({ type: 'operator', value: '*', position: token.position });
      if (tokens.length > MAX_TOKEN_COUNT) {
        return {
          ok: false,
          error: {
            code: 'TOO_MANY_TOKENS',
            message: `Expression exceeds the maximum token limit (${MAX_TOKEN_COUNT}).`,
            position: token.position,
          },
        };
      }
    }
    tokens.push(token);
    if (tokens.length > MAX_TOKEN_COUNT) {
      return {
        ok: false,
        error: {
          code: 'TOO_MANY_TOKENS',
          message: `Expression exceeds the maximum token limit (${MAX_TOKEN_COUNT}).`,
          position: token.position,
        },
      };
    }
  }

  return { ok: true, tokens };
}

class ParserAbortError extends Error {
  readonly details: ExpressionError;

  constructor(details: ExpressionError) {
    super(details.message);
    this.details = details;
  }
}

/**
 * Safely tokenizes and parses a mathematical expression into a typed AST.
 * Accepts optional leading left-hand side such as `x(t) = ...`.
 */
export function parseExpression(input: string): ParseExpressionResult {
  if (typeof input !== 'string') {
    return {
      ok: false,
      error: {
        code: 'EMPTY_INPUT',
        message: 'Expression must be a string.',
        position: 0,
      },
    };
  }

  if (input.length > MAX_EXPRESSION_LENGTH) {
    return {
      ok: false,
      error: {
        code: 'INPUT_TOO_LONG',
        message: `Expression exceeds the maximum length of ${MAX_EXPRESSION_LENGTH} characters.`,
        position: MAX_EXPRESSION_LENGTH,
      },
    };
  }

  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_INPUT',
        message: 'Enter a mathematical expression in terms of t.',
        position: 0,
      },
    };
  }

  let startOffset = 0;
  let lhsLabel: string | null = null;
  const lhsMatch = LHS_PREFIX_PATTERN.exec(input);
  if (lhsMatch && lhsMatch[1]) {
    startOffset = lhsMatch[0].length;
    lhsLabel = lhsMatch[1].replace(/\s+/g, '').replace(/=$/, '');
  }

  const remaining = input.slice(startOffset).trim();
  if (remaining.length === 0) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_INPUT',
        message: 'Enter a mathematical expression after the equals sign.',
        position: startOffset,
      },
    };
  }

  const lexResult = tokenize(input, startOffset);
  if (!lexResult.ok) {
    return lexResult;
  }

  const tokens = lexResult.tokens;
  let cursor = 0;
  let nodeCount = 0;
  let maxDepth = 0;

  const peek = (): Token | undefined => tokens[cursor];
  const consume = (): Token => tokens[cursor++]!;

  const registerNode = <T extends ExpressionNode>(node: T, depth: number): T => {
    nodeCount++;
    if (nodeCount > MAX_AST_NODES) {
      throw new ParserAbortError({
        code: 'TOO_MANY_NODES',
        message: `Expression exceeds the maximum AST complexity (${MAX_AST_NODES} nodes).`,
        position: node.position,
      });
    }
    if (depth > maxDepth) {
      maxDepth = depth;
    }
    return node;
  };

  const enterNesting = (depth: number, position: number): number => {
    const next = depth + 1;
    if (next > MAX_PARSER_NESTING_DEPTH) {
      throw new ParserAbortError({
        code: 'MAX_DEPTH_EXCEEDED',
        message: `Expression nesting exceeds the maximum depth (${MAX_PARSER_NESTING_DEPTH}).`,
        position,
      });
    }
    return next;
  };

  const parseAdditive = (depth: number): ExpressionNode => {
    let left = parseMultiplicative(depth);
    while (true) {
      const token = peek();
      if (token?.type === 'operator' && (token.value === '+' || token.value === '-')) {
        consume();
        const right = parseMultiplicative(depth);
        left = registerNode(
          { type: 'binary', operator: token.value, left, right, position: token.position },
          depth,
        );
      } else {
        break;
      }
    }
    return left;
  };

  const parseMultiplicative = (depth: number): ExpressionNode => {
    let left = parseUnary(depth);
    while (true) {
      const token = peek();
      if (token?.type === 'operator' && (token.value === '*' || token.value === '/')) {
        consume();
        const right = parseUnary(depth);
        left = registerNode(
          { type: 'binary', operator: token.value, left, right, position: token.position },
          depth,
        );
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (depth: number): ExpressionNode => {
    const token = peek();
    if (token?.type === 'operator' && (token.value === '+' || token.value === '-')) {
      consume();
      const nextDepth = enterNesting(depth, token.position);
      const operand = parseUnary(nextDepth);
      return registerNode(
        { type: 'unary', operator: token.value, operand, position: token.position },
        depth,
      );
    }
    return parsePower(depth);
  };

  const parsePower = (depth: number): ExpressionNode => {
    const base = parsePrimary(depth);
    const token = peek();
    if (token?.type === 'operator' && token.value === '^') {
      consume();
      const nextDepth = enterNesting(depth, token.position);
      // Right-associative: `2^3^2` -> `2^(3^2)` and allows `e^-t`.
      const exponent = parseUnary(nextDepth);
      return registerNode(
        { type: 'binary', operator: '^', left: base, right: exponent, position: token.position },
        depth,
      );
    }
    return base;
  };

  const parsePrimary = (depth: number): ExpressionNode => {
    const token = peek();
    if (!token) {
      throw new ParserAbortError({
        code: 'UNEXPECTED_TOKEN',
        message: 'Unexpected end of expression.',
        position: input.length,
      });
    }

    if (token.type === 'number') {
      consume();
      return registerNode({ type: 'number', value: token.value, position: token.position }, depth);
    }

    if (token.type === 'lparen') {
      consume();
      const nextDepth = enterNesting(depth, token.position);
      if (peek()?.type === 'rparen') {
        throw new ParserAbortError({
          code: 'UNEXPECTED_TOKEN',
          message: `Empty parentheses at position ${token.position + 1}.`,
          position: token.position,
        });
      }
      const inner = parseAdditive(nextDepth);
      const close = peek();
      if (!close || close.type !== 'rparen') {
        throw new ParserAbortError({
          code: 'UNMATCHED_PAREN',
          message: `Missing closing parenthesis for "(" at position ${token.position + 1}.`,
          position: token.position,
        });
      }
      consume();
      return inner;
    }

    if (token.type === 'identifier') {
      consume();
      const name = token.value;

      if (name === 't') {
        return registerNode({ type: 'variable', name: 't', position: token.position }, depth);
      }
      if (name === 'pi' || name === 'π') {
        return registerNode(
          { type: 'constant', name: 'pi', symbol: 'π', value: Math.PI, position: token.position },
          depth,
        );
      }
      if (name === 'e') {
        return registerNode(
          { type: 'constant', name: 'e', symbol: 'e', value: Math.E, position: token.position },
          depth,
        );
      }

      if (FUNCTION_SET.has(name)) {
        const lparen = peek();
        if (!lparen || lparen.type !== 'lparen') {
          throw new ParserAbortError({
            code: 'UNEXPECTED_TOKEN',
            message: `Function "${name}" requires parentheses, e.g. ${name}(t), at position ${token.position + 1}.`,
            position: token.position,
          });
        }
        consume();
        const nextDepth = enterNesting(depth, token.position);
        if (peek()?.type === 'rparen') {
          throw new ParserAbortError({
            code: 'UNEXPECTED_TOKEN',
            message: `Function "${name}" requires an argument at position ${lparen.position + 1}.`,
            position: lparen.position,
          });
        }
        const argument = parseAdditive(nextDepth);
        const rparen = peek();
        if (!rparen || rparen.type !== 'rparen') {
          throw new ParserAbortError({
            code: 'UNMATCHED_PAREN',
            message: `Missing closing parenthesis for function "${name}(" at position ${lparen.position + 1}.`,
            position: lparen.position,
          });
        }
        consume();
        return registerNode(
          {
            type: 'call',
            name: name as ExpressionFunctionName,
            argument,
            position: token.position,
          },
          depth,
        );
      }

      if (peek()?.type === 'lparen') {
        throw new ParserAbortError({
          code: 'UNKNOWN_FUNCTION',
          message: `Unknown function "${name}" at position ${token.position + 1}. Supported: ${SUPPORTED_FUNCTIONS.join(', ')}.`,
          position: token.position,
        });
      }

      throw new ParserAbortError({
        code: 'UNKNOWN_VARIABLE',
        message: `Unknown symbol "${name}" at position ${token.position + 1}. Use variable t, constants π / e, or a supported function.`,
        position: token.position,
      });
    }

    if (token.type === 'rparen') {
      throw new ParserAbortError({
        code: 'UNMATCHED_PAREN',
        message: `Unmatched closing parenthesis ")" at position ${token.position + 1}.`,
        position: token.position,
      });
    }

    throw new ParserAbortError({
      code: 'UNEXPECTED_TOKEN',
      message: `Unexpected operator "${token.value}" at position ${token.position + 1}.`,
      position: token.position,
    });
  };

  try {
    const root = parseAdditive(1);
    const trailing = peek();
    if (trailing) {
      if (trailing.type === 'rparen') {
        return {
          ok: false,
          error: {
            code: 'UNMATCHED_PAREN',
            message: `Unmatched closing parenthesis ")" at position ${trailing.position + 1}.`,
            position: trailing.position,
          },
        };
      }
      return {
        ok: false,
        error: {
          code: 'UNEXPECTED_TOKEN',
          message: `Unexpected token at position ${trailing.position + 1}.`,
          position: trailing.position,
        },
      };
    }

    return {
      ok: true,
      expression: {
        rawInput: input,
        normalizedExpression: remaining,
        lhsLabel,
        root,
        nodeCount,
        tokenCount: tokens.length,
        maxDepth,
      },
    };
  } catch (error) {
    if (error instanceof ParserAbortError) {
      return { ok: false, error: error.details };
    }
    throw error;
  }
}

function evaluateNormalizedSinc(x: number): number {
  if (x === 0) {
    return 1;
  }
  const u = Math.PI * x;
  if (Math.abs(u) < SINC_TAYLOR_THRESHOLD) {
    const u2 = u * u;
    return 1 - u2 / 6 + (u2 * u2) / 120;
  }
  return Math.sin(u) / u;
}

class EvalAbortError extends Error {
  readonly details: ExpressionError;

  constructor(details: ExpressionError) {
    super(details.message);
    this.details = details;
  }
}

function evaluateNode(node: ExpressionNode, time: number): number {
  switch (node.type) {
    case 'number':
      return node.value;
    case 'constant':
      return node.value;
    case 'variable':
      return time;
    case 'unary': {
      const value = evaluateNode(node.operand, time);
      const result = node.operator === '-' ? -value : value;
      if (!Number.isFinite(result)) {
        throw new EvalAbortError({
          code: 'NON_FINITE_RESULT',
          message: 'Expression produced a non-finite value.',
          position: node.position,
        });
      }
      return normalizeZero(result);
    }
    case 'binary': {
      const left = evaluateNode(node.left, time);
      const right = evaluateNode(node.right, time);
      let result: number;

      switch (node.operator) {
        case '+':
          result = left + right;
          break;
        case '-':
          result = left - right;
          break;
        case '*':
          result = left * right;
          break;
        case '/':
          if (right === 0) {
            throw new EvalAbortError({
              code: 'DIVISION_BY_ZERO',
              message: `Division by zero at t = ${time}.`,
              position: node.position,
            });
          }
          result = left / right;
          break;
        case '^':
          if (left === 0 && right < 0) {
            throw new EvalAbortError({
              code: 'DIVISION_BY_ZERO',
              message: `Zero raised to a negative power at t = ${time}.`,
              position: node.position,
            });
          }
          if (left < 0 && !Number.isInteger(right)) {
            throw new EvalAbortError({
              code: 'DOMAIN_ERROR',
              message: `Negative base raised to a non-integer power at t = ${time}.`,
              position: node.position,
            });
          }
          result = Math.pow(left, right);
          break;
      }

      if (!Number.isFinite(result)) {
        throw new EvalAbortError({
          code: 'NON_FINITE_RESULT',
          message: `Expression overflowed or became non-finite at t = ${time}.`,
          position: node.position,
        });
      }
      return normalizeZero(result);
    }
    case 'call': {
      const arg = evaluateNode(node.argument, time);
      let result: number;

      switch (node.name) {
        case 'sin':
          result = Math.sin(arg);
          break;
        case 'cos':
          result = Math.cos(arg);
          break;
        case 'tan':
          if (Math.abs(Math.cos(arg)) < ASYMPTOTE_COS_TOLERANCE) {
            throw new EvalAbortError({
              code: 'DOMAIN_ERROR',
              message: `tan() is undefined near asymptote at t = ${time}.`,
              position: node.position,
            });
          }
          result = Math.tan(arg);
          break;
        case 'exp':
          result = Math.exp(arg);
          break;
        case 'log':
          if (arg <= 0) {
            throw new EvalAbortError({
              code: 'DOMAIN_ERROR',
              message: `log() requires a positive argument (got ${arg} at t = ${time}).`,
              position: node.position,
            });
          }
          result = Math.log10(arg);
          break;
        case 'ln':
          if (arg <= 0) {
            throw new EvalAbortError({
              code: 'DOMAIN_ERROR',
              message: `ln() requires a positive argument (got ${arg} at t = ${time}).`,
              position: node.position,
            });
          }
          result = Math.log(arg);
          break;
        case 'sqrt':
          if (arg < 0) {
            throw new EvalAbortError({
              code: 'DOMAIN_ERROR',
              message: `sqrt() requires a non-negative argument (got ${arg} at t = ${time}).`,
              position: node.position,
            });
          }
          result = Math.sqrt(arg);
          break;
        case 'abs':
          result = Math.abs(arg);
          break;
        case 'sinc':
          result = evaluateNormalizedSinc(arg);
          break;
      }

      if (!Number.isFinite(result)) {
        throw new EvalAbortError({
          code: 'NON_FINITE_RESULT',
          message: `Function "${node.name}()" produced a non-finite value at t = ${time}.`,
          position: node.position,
        });
      }
      return normalizeZero(result);
    }
  }
}

/**
 * Evaluates a parsed AST at a finite time `t`.
 * Never throws for mathematical domain or overflow errors; returns an `EvaluationResult`.
 */
export function evaluateExpression(
  expression: ParsedExpression,
  time: number,
): EvaluationResult {
  if (!Number.isFinite(time)) {
    return {
      ok: false,
      error: {
        code: 'INVALID_TIME',
        message: `Time t must be a finite number. Received: ${time}`,
        position: null,
      },
    };
  }

  try {
    const value = evaluateNode(expression.root, time);
    return { ok: true, value };
  } catch (error) {
    if (error instanceof EvalAbortError) {
      return { ok: false, error: error.details };
    }
    throw error;
  }
}

/**
 * Convenience helper accepting either a raw equation string or a pre-parsed expression.
 */
export function evaluateExpressionAtTime(
  expressionOrInput: string | ParsedExpression,
  time: number,
): EvaluationResult {
  if (typeof expressionOrInput === 'string') {
    const parsed = parseExpression(expressionOrInput);
    if (!parsed.ok) {
      return parsed;
    }
    return evaluateExpression(parsed.expression, time);
  }
  return evaluateExpression(expressionOrInput, time);
}

/** Returns true when a subtree contains no reference to variable `t`. */
function isConstantSubtree(node: ExpressionNode): boolean {
  switch (node.type) {
    case 'number':
    case 'constant':
      return true;
    case 'variable':
      return false;
    case 'unary':
      return isConstantSubtree(node.operand);
    case 'binary':
      return isConstantSubtree(node.left) && isConstantSubtree(node.right);
    case 'call':
      return isConstantSubtree(node.argument);
  }
}

function tryEvalConstant(node: ExpressionNode): number | null {
  if (!isConstantSubtree(node)) {
    return null;
  }
  try {
    const val = evaluateNode(node, 0);
    return Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

/** Extracts exact affine parameters (slope * t + intercept) strictly from the AST. */
function tryExtractAffine(node: ExpressionNode): { slope: number; intercept: number } | null {
  const constVal = tryEvalConstant(node);
  if (constVal !== null) {
    return { slope: 0, intercept: constVal };
  }
  if (node.type === 'variable') {
    return { slope: 1, intercept: 0 };
  }
  if (node.type === 'unary') {
    const inner = tryExtractAffine(node.operand);
    if (!inner) return null;
    return node.operator === '-'
      ? { slope: -inner.slope, intercept: -inner.intercept }
      : inner;
  }
  if (node.type === 'binary') {
    if (node.operator === '+' || node.operator === '-') {
      const l = tryExtractAffine(node.left);
      const r = tryExtractAffine(node.right);
      if (!l || !r) return null;
      return node.operator === '+'
        ? { slope: l.slope + r.slope, intercept: l.intercept + r.intercept }
        : { slope: l.slope - r.slope, intercept: l.intercept - r.intercept };
    }
    if (node.operator === '*') {
      const lc = tryEvalConstant(node.left);
      const rc = tryEvalConstant(node.right);
      if (lc !== null) {
        const r = tryExtractAffine(node.right);
        return r ? { slope: lc * r.slope, intercept: lc * r.intercept } : null;
      }
      if (rc !== null) {
        const l = tryExtractAffine(node.left);
        return l ? { slope: l.slope * rc, intercept: l.intercept * rc } : null;
      }
    }
    if (node.operator === '/') {
      const rc = tryEvalConstant(node.right);
      if (rc !== null && rc !== 0) {
        const l = tryExtractAffine(node.left);
        return l ? { slope: l.slope / rc, intercept: l.intercept / rc } : null;
      }
    }
  }
  return null;
}

/**
 * Strictly extracts parameters for `A * sin(2πft + φ) + D` or `A * cos(2πft + φ) + D`
 * directly from the AST (no regex guessing). Returns `null` for any other structure.
 */
function tryExtractSinusoidParameters(root: ExpressionNode): ExtractedSinusoidParameters | null {
  const extractCore = (
    node: ExpressionNode,
  ): { amplitude: number; kind: 'sine' | 'cosine'; omega: number; phase: number } | null => {
    if (node.type === 'call' && (node.name === 'sin' || node.name === 'cos')) {
      const affine = tryExtractAffine(node.argument);
      if (!affine || affine.slope === 0) {
        return null;
      }
      return {
        amplitude: 1,
        kind: node.name === 'sin' ? 'sine' : 'cosine',
        omega: affine.slope,
        phase: affine.intercept,
      };
    }
    if (node.type === 'unary') {
      const inner = extractCore(node.operand);
      if (!inner) return null;
      return node.operator === '-'
        ? { ...inner, amplitude: -inner.amplitude }
        : inner;
    }
    if (node.type === 'binary' && node.operator === '*') {
      const lc = tryEvalConstant(node.left);
      if (lc !== null) {
        const r = extractCore(node.right);
        return r ? { ...r, amplitude: lc * r.amplitude } : null;
      }
      const rc = tryEvalConstant(node.right);
      if (rc !== null) {
        const l = extractCore(node.left);
        return l ? { ...l, amplitude: l.amplitude * rc } : null;
      }
    }
    return null;
  };

  let coreNode: ExpressionNode = root;
  let dcOffset = 0;

  if (root.type === 'binary' && (root.operator === '+' || root.operator === '-')) {
    const rc = tryEvalConstant(root.right);
    const lc = tryEvalConstant(root.left);
    if (rc !== null) {
      coreNode = root.left;
      dcOffset = root.operator === '+' ? rc : -rc;
    } else if (lc !== null && root.operator === '+') {
      coreNode = root.right;
      dcOffset = lc;
    } else if (lc !== null && root.operator === '-') {
      const inner = extractCore(root.right);
      if (!inner) return null;
      const freq = Math.abs(inner.omega) / (2 * Math.PI);
      const amp = -inner.amplitude;
      if (!Number.isFinite(freq) || freq === 0 || !Number.isFinite(amp)) return null;
      return {
        kind: inner.kind,
        amplitude: amp,
        frequencyHz: freq,
        phaseRadians: inner.omega < 0 ? (inner.kind === 'sine' ? Math.PI - inner.phase : -inner.phase) : inner.phase,
        phaseDegrees:
          (inner.omega < 0 ? (inner.kind === 'sine' ? Math.PI - inner.phase : -inner.phase) : inner.phase) *
          RADIANS_TO_DEGREES,
        dcOffset: normalizeZero(lc),
      };
    } else {
      return null;
    }
  }

  const core = extractCore(coreNode);
  if (!core || core.amplitude === 0) {
    return null;
  }

  // Handle negative omega cleanly by preserving exact mathematical equivalence.
  let effectiveAmplitude = core.amplitude;
  let effectivePhase = core.phase;
  let effectiveOmega = core.omega;
  if (effectiveOmega < 0) {
    effectiveOmega = -effectiveOmega;
    if (core.kind === 'sine') {
      effectiveAmplitude = -effectiveAmplitude;
      effectivePhase = -effectivePhase;
    } else {
      effectivePhase = -effectivePhase;
    }
  }

  const frequencyHz = effectiveOmega / (2 * Math.PI);
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0 || !Number.isFinite(dcOffset)) {
    return null;
  }

  return {
    kind: core.kind,
    amplitude: normalizeZero(effectiveAmplitude),
    frequencyHz: normalizeZero(frequencyHz),
    phaseRadians: normalizeZero(effectivePhase),
    phaseDegrees: normalizeZero(effectivePhase * RADIANS_TO_DEGREES),
    dcOffset: normalizeZero(dcOffset),
  };
}

const OPERATOR_LABELS: Readonly<Record<ExpressionOperator, string>> = {
  '+': 'addition',
  '-': 'subtraction',
  '*': 'multiplication',
  '/': 'division',
  '^': 'exponentiation',
};

const FUNCTION_LABELS: Readonly<Record<ExpressionFunctionName, string>> = {
  sin: 'sine',
  cos: 'cosine',
  tan: 'tangent',
  exp: 'exponential',
  log: 'base-10 logarithm',
  ln: 'natural logarithm',
  sqrt: 'square root',
  abs: 'absolute value',
  sinc: 'normalized sinc',
};

/**
 * Inspects the parsed AST to report factual structural details without guessing
 * unsupported waveform properties.
 */
export function analyzeExpression(expression: ParsedExpression): ExpressionAnalysis {
  let hasVariable = false;
  const functions: ExpressionFunctionName[] = [];
  const constants: Array<'π' | 'e'> = [];
  const operators: ExpressionOperator[] = [];
  let hasTrigonometric = false;
  let hasExponential = false;
  let hasPolynomialPower = false;

  const addUnique = <T,>(list: T[], item: T): void => {
    if (!list.includes(item)) {
      list.push(item);
    }
  };

  const containsVariableT = (node: ExpressionNode): boolean => {
    switch (node.type) {
      case 'variable':
        return true;
      case 'number':
      case 'constant':
        return false;
      case 'unary':
        return containsVariableT(node.operand);
      case 'binary':
        return containsVariableT(node.left) || containsVariableT(node.right);
      case 'call':
        return containsVariableT(node.argument);
    }
  };

  const walk = (node: ExpressionNode): void => {
    switch (node.type) {
      case 'number':
        return;
      case 'variable':
        hasVariable = true;
        return;
      case 'constant':
        addUnique(constants, node.symbol);
        return;
      case 'unary':
        if (node.operator === '-') {
          addUnique(operators, '-');
        }
        walk(node.operand);
        return;
      case 'binary':
        addUnique(operators, node.operator);
        if (node.operator === '^') {
          if (node.left.type === 'constant' && node.left.name === 'e') {
            hasExponential = true;
          }
          const expVal = tryEvalConstant(node.right);
          if (
            containsVariableT(node.left) &&
            expVal !== null &&
            Number.isInteger(expVal) &&
            expVal >= 2
          ) {
            hasPolynomialPower = true;
          }
        }
        walk(node.left);
        walk(node.right);
        return;
      case 'call':
        addUnique(functions, node.name);
        if (node.name === 'sin' || node.name === 'cos' || node.name === 'tan') {
          hasTrigonometric = true;
        }
        if (node.name === 'exp') {
          hasExponential = true;
        }
        walk(node.argument);
        return;
    }
  };

  walk(expression.root);

  const complexity: ExpressionAnalysis['complexity'] =
    expression.nodeCount <= 6
      ? 'simple'
      : expression.nodeCount <= 16
        ? 'moderate'
        : 'complex';

  const parts: string[] = [];
  if (functions.length > 0) {
    const fnNames = functions.map((fn) => `${FUNCTION_LABELS[fn]} function`).join(', ');
    parts.push(fnNames);
  }
  if (operators.length > 0) {
    parts.push(operators.map((op) => OPERATOR_LABELS[op]).join(', '));
  }
  if (constants.length > 0) {
    parts.push(
      constants.length === 1
        ? `the constant ${constants[0]}`
        : `the constants ${constants.join(' and ')}`,
    );
  }

  const summary =
    parts.length === 0
      ? hasVariable
        ? 'Your equation consists of the independent time variable t.'
        : 'Your equation evaluates to a constant value.'
      : `Your equation contains ${parts.join(', ')}.`;

  return {
    variable: hasVariable ? 't' : null,
    functions,
    constants,
    operators,
    nodeCount: expression.nodeCount,
    maxDepth: expression.maxDepth,
    complexity,
    hasTrigonometric,
    hasExponential,
    hasPolynomialPower,
    summary,
    sinusoidParameters: tryExtractSinusoidParameters(expression.root),
  };
}
