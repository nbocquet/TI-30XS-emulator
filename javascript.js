// ============================================================
// SECTION 1: CalcError
// ============================================================

class CalcError extends Error {
  constructor(type) {
    super(type);
    this.type = type;
  }
}

// ============================================================
// SECTION 2: Evaluator (Shunting-Yard → RPN)
// ============================================================

class Evaluator {
  static OPERATORS = {
    '+':    { precedence: 1, assoc: 'L' },
    '-':    { precedence: 1, assoc: 'L' },
    '*':    { precedence: 2, assoc: 'L' },
    '/':    { precedence: 2, assoc: 'L' },
    'frac': { precedence: 6, assoc: 'L' },
    'mixed':{ precedence: 1, assoc: 'L' }, // mixed-number join: unit + fraction (lower than frac)
    'int/': { precedence: 2, assoc: 'L' }, // integer division
    'nPr':  { precedence: 2.5, assoc: 'L' },
    'nCr':  { precedence: 2.5, assoc: 'L' },
    '^':    { precedence: 4, assoc: 'R' },
    'nthroot': { precedence: 4, assoc: 'R' },
  };
  static UNARY_PREC = 3; // between * (2) and ^ (4), right-associative
  static TWO_ARG_FUNCS = new Set(['nthroot', 'nPr', 'nCr', 'round', 'min', 'max', 'gcd', 'lcm', 'remainder', 'randint', 'R_Pr', 'R_Pt', 'P_Rx', 'P_Ry']);

  // ----- Angle conversion -----

  static _toRad(x, mode) {
    if (mode === 'DEG')  return x * Math.PI / 180;
    if (mode === 'GRAD') return x * Math.PI / 200;
    return x;
  }

  static _fromRad(x, mode) {
    if (mode === 'DEG')  return x * 180 / Math.PI;
    if (mode === 'GRAD') return x * 200 / Math.PI;
    return x;
  }

  // ----- Arithmetic helpers -----

  static _factorial(n) {
    if (!Number.isInteger(n) || n < 0 || n > 69) throw new CalcError('DOMAIN ERROR');
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }

  static _nPr(n, r) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n)
      throw new CalcError('DOMAIN ERROR');
    return Evaluator._factorial(n) / Evaluator._factorial(n - r);
  }

  static _nCr(n, r) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n)
      throw new CalcError('DOMAIN ERROR');
    return Evaluator._factorial(n) / (Evaluator._factorial(r) * Evaluator._factorial(n - r));
  }

  static _nthRoot(index, value) {
    if (index === 0 || (value < 0 && Math.abs(index % 2) !== 1))
      throw new CalcError('DOMAIN ERROR');
    if (value === 0 && index < 0) throw new CalcError('DIVIDE BY 0');
    const root = Math.pow(Math.abs(value), 1 / index);
    return value < 0 ? -root : root;
  }

  static _applyOperator(op, a, b) {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/':
      case 'frac':
        if (b === 0) throw new CalcError('DIVIDE BY 0');
        return a / b;
      case 'mixed':
        // unit + fractional part; the unit's sign carries the whole quantity (−1¾ = −(1+¾))
        return a < 0 ? a - b : a + b;
      case 'nPr': return Evaluator._nPr(a, b);
      case 'nCr': return Evaluator._nCr(a, b);
      case 'nthroot': return Evaluator._nthRoot(a, b);
      case '^':
        if (a === 0 && b < 0)           throw new CalcError('DIVIDE BY 0');
        if (a < 0 && !Number.isInteger(b)) throw new CalcError('DOMAIN ERROR');
        return Math.pow(a, b);
      case 'int/':
        if (b === 0) throw new CalcError('DIVIDE BY 0');
        return Math.trunc(a / b);
      default:
        throw new CalcError('SYNTAX ERROR');
    }
  }

  static _applyFunction(name, args, mode) {
    const [a, b] = args;
    const trig = v => Math.abs(v) < 1e-10 ? 0 : v;

    switch (name) {
      case 'sin':      return trig(Math.sin(Evaluator._toRad(a, mode)));
      case 'cos':      return trig(Math.cos(Evaluator._toRad(a, mode)));
      case 'tan': {
        const r = Evaluator._toRad(a, mode);
        if (Math.abs(Math.cos(r)) < 1e-10) throw new CalcError('DOMAIN ERROR');
        return trig(Math.tan(r));
      }
      case 'asin':
        if (Math.abs(a) > 1) throw new CalcError('DOMAIN ERROR');
        return Evaluator._fromRad(Math.asin(a), mode);
      case 'acos':
        if (Math.abs(a) > 1) throw new CalcError('DOMAIN ERROR');
        return Evaluator._fromRad(Math.acos(a), mode);
      case 'atan':     return Evaluator._fromRad(Math.atan(a), mode);
      case 'sinh':     return Math.sinh(a);
      case 'cosh':     return Math.cosh(a);
      case 'tanh':     return Math.tanh(a);
      case 'asinh':    return Math.asinh(a);
      case 'acosh':
        if (a < 1) throw new CalcError('DOMAIN ERROR');
        return Math.acosh(a);
      case 'atanh':
        if (Math.abs(a) >= 1) throw new CalcError('DOMAIN ERROR');
        return Math.atanh(a);
      case 'ln':
        if (a <= 0) throw new CalcError('DOMAIN ERROR');
        return Math.log(a);
      case 'log':
        if (a <= 0) throw new CalcError('DOMAIN ERROR');
        return Math.log10(a);
      case 'sqrt':
        if (a < 0) throw new CalcError('DOMAIN ERROR');
        return Math.sqrt(a);
      case 'cbrt':     return Math.cbrt(a);
      case 'abs':      return Math.abs(a);
      case 'exp':      return Math.exp(a);
      case 'pow10':    return Math.pow(10, a);
      case 'factorial': return Evaluator._factorial(a);
      case 'nthroot':   return Evaluator._nthRoot(a, b);
      case 'nPr':      return Evaluator._nPr(a, b);
      case 'nCr':      return Evaluator._nCr(a, b);
      case 'percent':  return a / 100;
      case 'topercent': return a * 100;
      case 'fractionDecimal': case 'improperMixed': return a;
      case 'square':   return a * a;
      case 'inverse':  return Evaluator._applyOperator('^', a, -1);
      case 'angleDeg':  return Evaluator._fromRad(Evaluator._toRad(a, 'DEG'), mode);
      case 'angleMin':  return Evaluator._fromRad(Evaluator._toRad(a / 60, 'DEG'), mode);
      case 'angleSec':  return Evaluator._fromRad(Evaluator._toRad(a / 3600, 'DEG'), mode);
      case 'angleRad':  return Evaluator._fromRad(a, mode);
      case 'angleGrad': return Evaluator._fromRad(Evaluator._toRad(a, 'GRAD'), mode);
      case 'toDms':
        if (!Number.isFinite(Evaluator._angleInDegrees(a, mode))) throw new CalcError('OVERFLOW');
        return a;
      case 'iPart':    return Math.trunc(a);
      case 'fPart':    return a - Math.trunc(a);
      case 'round':    return Math.round(a * Math.pow(10, b)) / Math.pow(10, b);
      case 'min':      return Math.min(a, b);
      case 'max':      return Math.max(a, b);
      case 'gcd': {
        const ga = Math.round(Math.abs(a)), gb = Math.round(Math.abs(b));
        return Evaluator._gcd(ga, gb);
      }
      case 'lcm': {
        const la = Math.round(Math.abs(a)), lb = Math.round(Math.abs(b));
        const g = Evaluator._gcd(la, lb);
        return g === 0 ? 0 : (la * lb) / g;
      }
      case 'remainder':
        if (b === 0) throw new CalcError('DIVIDE BY 0');
        return a - Math.trunc(a / b) * b;
      case 'randint':
        if (!Number.isInteger(a) || !Number.isInteger(b) || a > b) throw new CalcError('DOMAIN ERROR');
        return Math.floor(Math.random() * (b - a + 1)) + a;
      case 'R_Pr':    return Math.sqrt(a * a + b * b);
      case 'R_Pt':    return Evaluator._fromRad(Math.atan2(b, a), mode);
      case 'P_Rx':    return a * Math.cos(Evaluator._toRad(b, mode));
      case 'P_Ry':    return a * Math.sin(Evaluator._toRad(b, mode));
      default:
        throw new CalcError('SYNTAX ERROR');
    }
  }

  // ----- Preprocessing -----

  static _operandStart(tokens, end) {
    let start = end - 1;
    while (tokens[start]?.type === 'postfix-function') start--;
    if (tokens[start]?.type !== 'rparen') return Math.max(start, 0);

    let depth = 1;
    while (start > 0 && depth > 0) {
      start--;
      if (tokens[start].type === 'rparen') depth++;
      else if (tokens[start].type === 'lparen') depth--;
    }
    if (start > 0 && tokens[start - 1].type === 'function') start--;
    return start;
  }

  static _preprocess(tokens) {
    const out = [];
    const angleOrder = { angleDeg: 1, angleMin: 2, angleSec: 3 };
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      const prev = out[out.length - 1];

      if (prev) {
        const prevIsVal = ['number', 'constant', 'rparen', 'postfix-function'].includes(prev.type);
        const currNeedMul = ['lparen', 'function', 'constant'].includes(t.type) ||
          (t.type === 'number' && prev.type !== 'number');
        if (prevIsVal && currNeedMul) {
          out.push({ type: 'operator', value: '*' });
        }
      }
      out.push(t);
      if (t.type !== 'postfix-function' || !angleOrder[t.value]) continue;

      const start = Evaluator._operandStart(out, out.length - 1);
      let order = angleOrder[t.value];
      let grouped = false;
      while (tokens[i + 1]?.type === 'number' && tokens[i + 2]?.type === 'postfix-function' &&
             angleOrder[tokens[i + 2].value] > order) {
        out.push({ type: 'operator', value: '+' }, tokens[i + 1], tokens[i + 2]);
        i += 2;
        order = angleOrder[tokens[i].value];
        grouped = true;
      }
      // The leading minus or subtraction applies to the whole angle, including minutes and seconds.
      if (grouped) {
        out.splice(start, 0, { type: 'lparen' });
        out.push({ type: 'rparen' });
      }
    }
    return out;
  }

  // ----- Shunting-Yard -----

  static _toRPN(tokens, printMode) {
    const output = [];
    const ops = [];
    const groups = [];
    let expectingValue = true;
    let pendingFunction = null;

    const topPrec = () => {
      const top = ops[ops.length - 1];
      if (!top) return -Infinity;
      if (top.type === 'operator')    return Evaluator.OPERATORS[top.value].precedence;
      if (top.type === 'unary-minus') return Evaluator.UNARY_PREC;
      return -Infinity;
    };

    const shouldPop = (inPrec, inAssoc) => {
      const top = ops[ops.length - 1];
      if (!top || top.type === 'lparen' || top.type === 'function') return false;
      const tp = topPrec();
      return tp > inPrec || (tp === inPrec && inAssoc === 'L');
    };

    for (const t of tokens) {
      if (pendingFunction && t.type !== 'lparen') throw new CalcError('SYNTAX ERROR');
      if (t.type === 'number' || t.type === 'constant') {
        if (!expectingValue) throw new CalcError('SYNTAX ERROR');
        output.push(t);
        expectingValue = false;
      } else if (t.type === 'function') {
        if (!expectingValue) throw new CalcError('SYNTAX ERROR');
        ops.push(t);
        pendingFunction = t.value;
      } else if (t.type === 'unary-minus') {
        if (!expectingValue) throw new CalcError('SYNTAX ERROR');
        ops.push(t);
      } else if (t.type === 'operator') {
        if (expectingValue || !Object.prototype.hasOwnProperty.call(Evaluator.OPERATORS, t.value))
          throw new CalcError('SYNTAX ERROR');
        const { precedence, assoc } = Evaluator.OPERATORS[t.value];
        const associativity = printMode === 'CLASSIC' && t.value === '^' ? 'L' : assoc;
        while (shouldPop(precedence, associativity)) output.push(ops.pop());
        ops.push(t);
        expectingValue = true;
      } else if (t.type === 'lparen') {
        if (!expectingValue) throw new CalcError('SYNTAX ERROR');
        groups.push({ fn: pendingFunction, commas: 0 });
        pendingFunction = null;
        ops.push(t);
      } else if (t.type === 'rparen') {
        const group = groups.pop();
        if (expectingValue || !group) throw new CalcError('SYNTAX ERROR');
        while (ops.length && ops[ops.length - 1].type !== 'lparen') {
          output.push(ops.pop());
        }
        if (!ops.length) throw new CalcError('SYNTAX ERROR');
        ops.pop(); // discard (
        if (group.fn) {
          const expectedCommas = Evaluator.TWO_ARG_FUNCS.has(group.fn) ? 1 : 0;
          if (group.commas !== expectedCommas) throw new CalcError('SYNTAX ERROR');
          output.push(ops.pop());
        }
      } else if (t.type === 'comma') {
        const group = groups[groups.length - 1];
        if (expectingValue || !group || !Evaluator.TWO_ARG_FUNCS.has(group.fn) || group.commas !== 0)
          throw new CalcError('SYNTAX ERROR');
        group.commas++;
        while (ops.length && ops[ops.length - 1].type !== 'lparen') {
          output.push(ops.pop());
        }
        if (!ops.length) throw new CalcError('SYNTAX ERROR');
        expectingValue = true;
      } else if (t.type === 'postfix-function') {
        if (expectingValue) throw new CalcError('SYNTAX ERROR');
        const precedence = ['topercent', 'toDms'].includes(t.value) ? 0 : 5;
        while (shouldPop(precedence, 'L')) output.push(ops.pop());
        output.push(t);
      } else {
        throw new CalcError('SYNTAX ERROR');
      }
    }

    if (expectingValue || groups.length) throw new CalcError('SYNTAX ERROR');
    while (ops.length) {
      if (ops[ops.length - 1].type === 'lparen') throw new CalcError('SYNTAX ERROR');
      output.push(ops.pop());
    }

    return output;
  }

  // ----- RPN Evaluation -----

  static _evalRPN(rpn, mode, ans, memory = {}) {
    const stack = [];

    for (const t of rpn) {
      if (t.type === 'number') {
        const v = parseFloat(t.value);
        if (isNaN(v)) throw new CalcError('SYNTAX ERROR');
        stack.push(v);
      } else if (t.type === 'constant') {
        switch (t.value) {
          case 'π':    stack.push(Math.PI); break;
          case 'e':    stack.push(Math.E);  break;
          case 'Ans':  stack.push(parseFloat(ans) || 0); break;
          case 'rand': stack.push(Math.random()); break;
          default:
            if (t.value in memory) { stack.push(memory[t.value]); break; }
            throw new CalcError('SYNTAX ERROR');
        }
      } else if (t.type === 'operator') {
        if (stack.length < 2) throw new CalcError('SYNTAX ERROR');
        const b = stack.pop(), a = stack.pop();
        stack.push(Evaluator._applyOperator(t.value, a, b));
      } else if (t.type === 'unary-minus') {
        if (!stack.length) throw new CalcError('SYNTAX ERROR');
        stack.push(-stack.pop());
      } else if (t.type === 'function') {
        if (Evaluator.TWO_ARG_FUNCS.has(t.value)) {
          if (stack.length < 2) throw new CalcError('SYNTAX ERROR');
          const b = stack.pop(), a = stack.pop();
          stack.push(Evaluator._applyFunction(t.value, [a, b], mode));
        } else {
          if (!stack.length) throw new CalcError('SYNTAX ERROR');
          stack.push(Evaluator._applyFunction(t.value, [stack.pop()], mode));
        }
      } else if (t.type === 'postfix-function') {
        if (!stack.length) throw new CalcError('SYNTAX ERROR');
        stack.push(Evaluator._applyFunction(t.value, [stack.pop()], mode));
      }
    }

    if (stack.length !== 1) throw new CalcError('SYNTAX ERROR');
    return stack[0];
  }

  // ----- Public API -----

  static evaluate(tokens, angleMode, ansValue, memory = {}, printMode = 'MATHPRINT') {
    if (!tokens || !tokens.length) throw new CalcError('SYNTAX ERROR');
    const pre = Evaluator._preprocess(tokens);
    const rpn = Evaluator._toRPN(pre, printMode);
    const result = Evaluator._evalRPN(rpn, angleMode, ansValue, memory);
    if (Number.isNaN(result)) throw new CalcError('DOMAIN ERROR');
    if (!Number.isFinite(result)) throw new CalcError('OVERFLOW');
    return result;
  }

  static formatResult(value) {
    if (Number.isNaN(value)) throw new CalcError('DOMAIN ERROR');
    if (!Number.isFinite(value)) throw new CalcError('OVERFLOW');

    const rounded = parseFloat(value.toPrecision(10));
    if (rounded === 0) return '0';

    const abs = Math.abs(rounded);
    if (abs >= 1e10 || abs < 1e-4) {
      return rounded.toExponential(6).toUpperCase().replace('E+', 'E');
    }
    return String(rounded);
  }

  static _gcd(a, b) {
    a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
    while (b) { const t = b; b = a % b; a = t; }
    return a;
  }

  // Returns { whole, n, d, sign } or null if no clean fraction with denom ≤ maxDenom
  static toFraction(x, maxDenom = 999) {
    const EPS = 5e-9;
    if (!isFinite(x) || isNaN(x)) return null;

    const sign  = x < 0 ? -1 : 1;
    const ax    = Math.abs(x);
    const whole = Math.floor(ax + EPS);
    let   frac  = ax - whole;

    if (frac < EPS || frac > 1 - EPS) {
      return { whole: sign * Math.round(ax), n: 0, d: 1, sign };
    }

    // Continued-fractions search
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1, b = frac, n = 0, d = 1;
    for (let i = 0; i < 64; i++) {
      const a  = Math.floor(b);
      const h  = a * h1 + h2;
      const k  = a * k1 + k2;
      if (k > maxDenom) break;
      [h2, h1] = [h1, h]; [k2, k1] = [k1, k];
      n = h1; d = k1;
      if (Math.abs(frac - h1 / k1) < EPS) break;
      const rem = b - a;
      if (Math.abs(rem) < EPS) break;
      b = 1 / rem;
    }

    if (Math.abs(frac - n / d) > EPS * 10) return null;

    const g = Evaluator._gcd(n, d);
    return { whole, n: n / g, d: d / g, sign };
  }

  static formatFraction({ whole, n, d, sign }) {
    const neg = sign < 0 ? '-' : '';
    if (n === 0) return neg + Math.abs(whole);
    if (whole === 0) return neg + n + '/' + d;
    return neg + whole + ' ' + n + '/' + d;
  }

  static _esc(s) {
    return String(s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  static _angleInDegrees(value, mode) {
    if (mode === 'RAD') return value * (180 / Math.PI);
    if (mode === 'GRAD') return value * 0.9;
    return value;
  }

  static toDMS(value, mode = 'DEG') {
    const degrees = Evaluator._angleInDegrees(value, mode);
    const absolute = Math.abs(degrees);
    const deg = Math.floor(absolute);
    const totalSeconds = (absolute - deg) * 3600;
    const minute = Math.floor(totalSeconds / 60);
    const remaining = totalSeconds - minute * 60;
    const seconds = remaining < 1e-10 ? 0 : Number(remaining.toPrecision(7));
    const minutes = minute + (seconds === 60 ? 1 : 0);
    return (degrees < 0 ? '-' : '') + (deg + Math.floor(minutes / 60)) + '°' +
      (minutes % 60) + "'" + (seconds % 60) + '"';
  }

  static formatFractionHTML({ whole, n, d, sign }) {
    const e   = Evaluator._esc;
    const neg = sign < 0 ? '-' : '';
    const fv  = (a, b) =>
      `<span class="frac-v"><span class="frac-n">${e(a)}</span><span class="frac-d">${e(b)}</span></span>`;
    if (n === 0) return neg + e(Math.abs(whole));
    if (whole === 0) return neg + fv(n, d);
    return neg + e(whole) + fv(n, d);
  }

  // Returns { n, d, sign } for x = sign*(n/d)*π, or null if not a clean π multiple
  static toPiMultiple(x, maxDenom = 99) {
    if (!Number.isFinite(x) || x === 0) return null;
    const ratio = Math.abs(x) / Math.PI;
    const frac  = Evaluator.toFraction(ratio, maxDenom);
    if (!frac) return null;
    const impN = frac.whole * frac.d + frac.n;
    // At large magnitudes a rounded x/π may look integral for unrelated inputs.
    if (impN === 0 || impN > 1e6 || !Evaluator._matchesExact(ratio, impN / frac.d)) return null;
    return { n: impN, d: frac.d, sign: x < 0 ? -1 : 1 };
  }

  static formatPiHTML({ n, d, sign }) {
    const e    = Evaluator._esc;
    const neg  = sign < 0 ? '-' : '';
    const fv   = (a, b) =>
      `<span class="frac-v"><span class="frac-n">${a}</span><span class="frac-d">${e(b)}</span></span>`;
    const nPart = n === 1 ? 'π' : e(n) + 'π';
    if (d === 1) return neg + nPart;
    return neg + fv(nPart, d);
  }

  static _matchesExact(value, candidate) {
    return Math.abs(value - candidate) <= 8 * Number.EPSILON * Math.max(Math.abs(value), Math.abs(candidate));
  }

  // Returns x = sign * n * √m / d (m square-free), or null.
  static toSqrtForm(x) {
    if (!Number.isFinite(x) || x === 0) return null;
    const sign = x < 0 ? -1 : 1;
    const square = x * x;
    if (square > 1e8) return null;
    const frac = Evaluator.toFraction(square, 9999);
    if (!frac) return null;
    const numerator = frac.whole * frac.d + frac.n;
    if (!numerator || !Evaluator._matchesExact(square, numerator / frac.d)) return null;
    // √(a/b) = √(a*b)/b. Bound work before factoring, including rational forms.
    let inside = numerator * frac.d;
    if (!Number.isSafeInteger(inside) || inside > 1e8) return null;

    let outside = 1;
    for (let p = 2; p * p <= inside; p++) {
      while (inside % (p * p) === 0) {
        inside /= p * p;
        outside *= p;
      }
    }
    if (inside === 1 || inside > 9999) return null;
    const divisor = Evaluator._gcd(outside, frac.d);
    const n = outside / divisor;
    const d = frac.d / divisor;
    return d === 1 ? { n, m: inside, sign } : { n, m: inside, sign, d };
  }

  static formatSqrtHTML({ n, m, sign, d = 1 }) {
    const e      = Evaluator._esc;
    const neg    = sign < 0 ? '-' : '';
    const radical = `√<span class="radical-content">${e(m)}</span>`;
    const numerator = (n === 1 ? '' : e(n)) + radical;
    if (d === 1) return neg + numerator;
    return `${neg}<span class="frac-v"><span class="frac-n">${numerator}</span><span class="frac-d">${e(d)}</span></span>`;
  }
}

// ============================================================
// SECTION 3: Calculator (state machine)
// ============================================================

const SECOND_MAP = {
  sin:           'asin',
  cos:           'acos',
  tan:           'atan',
  ln:            'exp',
  log:           'pow10',
  math:          'cbrt',
  'n/d':         'und',
  exponent:      'nd-und',
  table:         'F↔D',
  'open-paren':  'percent',
  'close-paren': 'topercent',
  'negative':    'ans',
  'probability': 'angle-menu',
  'delete':      'ins',
  data:          'stats',
  sto:           'rcl',
  variables:     'clear-variables',
  division:      'constant-operation',
  addition:      'contrast-up',
  subtraction:   'contrast-down',
  on:            'off',
  zero:          'reset',
  left:          'start-of-expression',
  right:         'end-of-expression',
  up:            'history-up',
  'decimal':     'comma',
  pi:            'hyp',
  power:         'xroot',
  mode:          'quit',
  squared:       'sqrt',
};

class Calculator {
  constructor() {
    this.tokens         = [];
    this.result         = null;
    this.error          = null;
    this.ans            = '0';
    this.angleMode      = 'DEG';
    this.secondActive   = false;
    this.hypActive      = false;
    this.justCalculated = false;
    this.openParenCount = 0;
    this.history        = [];
    this.historyIndex   = -1;
    this.memory         = { x: 0, y: 0, z: 0, t: 0, a: 0, b: 0, c: 0 };
    this.isOff          = false;
    this.rawValue       = null;
    this.cursorPos      = 0;
    this.numberOffset   = null;
    this.insertActive   = false;
    this.fracDisplay    = true;
    this.fracMixed      = false;
    this.presentation   = null;
    this.resultDmsMode  = null;
    this.menuState      = null;
    this.notation       = 'NORM';
    this.decimalPlaces  = null;
    this.printMode      = 'MATHPRINT';
    this.contrast       = 0;
    this.dataTools      = null;
    this.variablePos   = null;
    this.historyDraft  = null;
    this.constantOperation = null;
    this.constantDraft = null;
    this.displayManager = null;
    this.secondScreen   = null;
  }

  // ----- Main dispatch -----

  handleKey(action, raw) {
    if (this.isOff && action !== 'on') return;

    const digit = (raw || '').trim();
    if (!action && digit === '0') action = 'zero';
    const effective = (this.secondActive && SECOND_MAP[action]) ? SECOND_MAP[action] : action;

    if (this.secondActive && action !== '2nd') {
      this._setSecond(false);
      this._notify();
    }

    if (this.menuState && effective !== '2nd') { this._handleMenuKey(effective, raw); return; }
    if (this.dataTools?.active && !['2nd', 'quit', 'off', 'on', 'reset', 'contrast-up', 'contrast-down'].includes(effective)) {
      if (this.dataTools.handleKey(effective, raw)) { this._notify(); return; }
    }
    if (effective !== 'variables') this.variablePos = null;
    if (this.historyDraft && !['up', 'down', 'history-up', 'calculate', '2nd', 'toggle-display', 'F↔D'].includes(effective)) {
      this._restoreHistoryDraft();
    }
    if (!effective) {
      if (/^\d$/.test(digit)) this._inputDigit(digit);
      return;
    }
    if (!['decimal', 'zero', 'delete', 'left', 'right', 'ins', '2nd'].includes(effective)) {
      this.numberOffset = null;
      this.insertActive = false;
    }

    // HYP mode: redirect trig functions to their hyperbolic equivalents
    let dispatched = effective;
    if (this.hypActive && effective !== 'hyp') {
      const HYP_MAP = { sin: 'sinh', cos: 'cosh', tan: 'tanh', asin: 'asinh', acos: 'acosh', atan: 'atanh' };
      if (HYP_MAP[effective]) {
        dispatched = HYP_MAP[effective];
        this.hypActive = false;
      }
    }

    this._dispatch(dispatched, raw);
  }

  _dispatch(action) {
    switch (action) {
      case 'on':               this._on();                          break;
      case 'off':              this._off();                         break;
      case 'clear':            this._clearKey();                    break;
      case 'delete':           this._delete();                      break;
      case 'calculate':        this._runCalculation();              break;
      case '2nd':              this._toggleSecond();                break;
      case 'mode':             this._openModeMenu();                break;
      case 'up':               if (!this._fracUp())   this._navigateHistory('up');   break;
      case 'down':             if (!this._fracDown()) this._navigateHistory('down'); break;
      case 'history-up':       this._navigateHistory('up');         break;
      case 'left':             this._cursorLeft();                  break;
      case 'right':            this._cursorRight();                 break;
      case 'start-of-expression': this._moveToBoundary(0);          break;
      case 'end-of-expression': this._moveToBoundary(this.tokens.length); break;
      case 'percent':          this._inputPostfix('percent');       break;
      case 'topercent':        this._toPercent();                   break;
      case 'ans':              this._inputConstant('Ans');          break;
      case 'und':              this._inputMixed();                  break;
      case 'nd-und':           this._inputFormatConversion('improperMixed'); break;
      case 'ins':              this._startInsertion();              break;
      case 'quit':             this._quit();                        break;
      case 'comma':            this._inputComma();                  break;
      case 'data': case 'stats': case 'table': this.dataTools?.open(action); this._notify(); break;
      case 'zero':             this._inputDigit('0');               break;
      case 'sto':              this._openStoMenu();                 break;
      case 'rcl':              this._openRclMenu();                 break;
      case 'variables':        this._selectVariable();              break;
      case 'clear-variables':  this._confirm('CLEAR VAR', () => this._clearVariables()); break;
      case 'reset':            this._confirm('RESET', () => this._reset(), true); break;
      case 'constant-operation': this._toggleConstantOperation();  break;
      case 'contrast-up':      this._changeContrast(1);             break;
      case 'contrast-down':    this._changeContrast(-1);            break;
      case 'angle-menu':       this._openAngleMenu();               break;
      case 'addition':         this._inputOperator('+');            break;
      case 'subtraction':      this._inputOperator('-');            break;
      case 'multiplication':   this._inputOperator('*');            break;
      case 'division':         this._inputOperator('/');            break;
      case 'n/d':              this._inputFrac();                   break;
      case 'power':            this._inputPower();                  break;
      case 'open-paren':       this._inputParen('(');              break;
      case 'close-paren':      this._inputParen(')');              break;
      case 'decimal':          this._inputDecimal();                break;
      case 'negative':         this._inputNegative();               break;
      case 'squared':          this._inputSquared();                break;
      case 'negative-exponent':this._inputInverse();                break;
      case 'exponent':         this._inputExponent();               break;
      case 'sin':              this._inputFunction('sin');          break;
      case 'cos':              this._inputFunction('cos');          break;
      case 'tan':              this._inputFunction('tan');          break;
      case 'asin':             this._inputFunction('asin');         break;
      case 'acos':             this._inputFunction('acos');         break;
      case 'atan':             this._inputFunction('atan');         break;
      case 'ln':               this._inputFunction('ln');           break;
      case 'log':              this._inputFunction('log');          break;
      case 'exp':              this._inputFunction('exp');          break;
      case 'pow10':            this._inputFunction('pow10');        break;
      case 'sqrt':             this._inputFunction('sqrt');         break;
      case 'cbrt':             this._inputFunction('cbrt');         break;
      case 'pi':               this._inputConstant('π');            break;
      case 'probability':      this._openPrbMenu();                 break;
      case 'math':             this._openMathMenu();                break;
      case 'toggle-display':   this._toggleFracDisplay();           break;
      case 'F↔D':             this._inputFormatConversion('fractionDecimal'); break;
      case 'hyp':              this._toggleHyp();                  break;
      case 'xroot':            this._inputXRoot();                  break;
      case 'sinh':             this._inputFunction('sinh');         break;
      case 'cosh':             this._inputFunction('cosh');         break;
      case 'tanh':             this._inputFunction('tanh');         break;
      case 'asinh':            this._inputFunction('asinh');        break;
      case 'acosh':            this._inputFunction('acosh');        break;
      case 'atanh':            this._inputFunction('atanh');        break;
      default: break;
    }
  }

  // ----- Input methods -----

  _inputDigit(d) {
    if (this.error) this.clear();
    if (this.justCalculated) {
      this.tokens = []; this.result = null; this.justCalculated = false; this.cursorPos = 0;
    }
    if (this._editNumberAtCursor(d)) return;

    const prev = this.tokens[this.cursorPos - 1];
    const next = this.tokens[this.cursorPos];

    if (prev && prev.type === 'number') {
      if (prev.value === '0') prev.value = d;
      else prev.value += d;
    } else if (next && next.type === 'number') {
      // Prepend to following number to avoid adjacent-number-token evaluation error;
      // advance cursor past the merged token so subsequent digits append normally.
      next.value = d + next.value;
      this.cursorPos++;
    } else {
      this.tokens.splice(this.cursorPos, 0, { type: 'number', value: d });
      this.cursorPos++;
    }
    this._notify();
  }

  _inputOperator(op) {
    if (this.error) { this.error = null; this._notify(); return; }

    if (this.justCalculated) {
      this.tokens = [{ type: 'constant', value: 'Ans' }];
      this.result = null;
      this.justCalculated = false;
      this.cursorPos = 1;
    }

    if (!this.tokens.length) {
      if (op === '-') {
        this.tokens.splice(this.cursorPos, 0, { type: 'unary-minus' });
        this.cursorPos++;
        this._notify();
      }
      return;
    }

    const prev = this.tokens[this.cursorPos - 1];
    if (prev && prev.type === 'operator') {
      prev.value = op;
      this._notify();
      return;
    }

    this.tokens.splice(this.cursorPos, 0, { type: 'operator', value: op });
    this.cursorPos++;
    this._notify();
  }

  _inputFunction(name) {
    if (this.error) this.clear();
    if (this.justCalculated) {
      this.tokens = []; this.result = null; this.justCalculated = false; this.cursorPos = 0;
    }
    this.tokens.splice(this.cursorPos, 0, { type: 'function', value: name }, { type: 'lparen' });
    this.cursorPos += 2;
    this._notify();
  }

  _inputConstant(name) {
    if (this.error) this.clear();
    if (this.justCalculated) {
      this.tokens = []; this.result = null; this.justCalculated = false; this.cursorPos = 0;
    }
    this.tokens.splice(this.cursorPos, 0, { type: 'constant', value: name });
    this.cursorPos++;
    this._notify();
  }

  _inputPower() {
    if (this.error) { this.error = null; this._notify(); return; }
    if (this.justCalculated) {
      this.tokens = [{ type: 'constant', value: 'Ans' }];
      this.result = null;
      this.justCalculated = false;
      this.cursorPos = 1;
    }
    if (!this.tokens.length) return;
    const prev = this.tokens[this.cursorPos - 1];
    if (prev && prev.type === 'operator') return;
    this.tokens.splice(this.cursorPos, 0,
      { type: 'operator', value: '^' },
      { type: 'lparen' },
      { type: 'rparen' }
    );
    this.cursorPos += 2; // cursor between ( and )
    this._notify();
  }

  // True only if toks is already a single fully-enclosing ( ... ) group.
  _isWrappedGroup(toks) {
    if (toks.length < 2 || toks[0].type !== 'lparen') return false;
    let depth = 0;
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].type === 'lparen')       depth++;
      else if (toks[i].type === 'rparen') { depth--; if (depth === 0) return i === toks.length - 1; }
    }
    return false;
  }

  _inputFrac() {
    if (this.error) { this.error = null; this._notify(); return; }
    // n/d enters fraction mode — it never reuses Ans. After a result, start fresh.
    if (this.justCalculated) {
      this.tokens = [];
      this.result = null;
      this.justCalculated = false;
      this.cursorPos = 0;
    }

    const prev = this.tokens[this.cursorPos - 1];
    // No numerator to the left (empty entry, just after a result, or right after an
    // operator/open-paren): drop in an empty ▯/▯ template with the cursor in the numerator.
    if (!prev || prev.type === 'operator' || prev.type === 'unary-minus' ||
        prev.type === 'lparen' || prev.type === 'comma') {
      this.tokens.splice(this.cursorPos, 0,
        { type: 'lparen' }, { type: 'rparen' },
        { type: 'operator', value: 'frac' },
        { type: 'lparen' }, { type: 'rparen' }
      );
      this.cursorPos += 1; // inside the numerator parens
      this._notify();
      return;
    }

    // Only the immediately-preceding operand becomes the numerator (like the real
    // device: "ce nombre devient le numérateur") — not the whole expression to the
    // left. So 4/5 + 6 [n/d] 5 gives 4/5 + 6/5, not (4/5+6)/5.
    const start = Evaluator._operandStart(this.tokens, this.cursorPos);

    // Wrap that operand in parens (unless already a single group) so it forms a
    // distinct box: the display strips the outer parens, and ▲/▼ can move between boxes.
    const numToks = this.tokens.slice(start, this.cursorPos);
    if (!this._isWrappedGroup(numToks)) {
      this.tokens.splice(start, 0, { type: 'lparen' });
      this.tokens.splice(this.cursorPos + 1, 0, { type: 'rparen' });
      this.cursorPos += 2;
    }

    this.tokens.splice(this.cursorPos, 0,
      { type: 'operator', value: 'frac' },
      { type: 'lparen' },
      { type: 'rparen' }
    );
    this.cursorPos += 2; // cursor between ( and )
    this._notify();
  }

  // 2nd+n/d — enter a mixed number "U n/d". The number just typed becomes the unit;
  // structure ( U mixed (n) frac (d) ) is atomic and evaluates to U + n/d.
  _inputMixed() {
    if (this.error) { this.error = null; this._notify(); return; }
    if (this.justCalculated) {
      this.tokens = []; this.result = null; this.justCalculated = false; this.cursorPos = 0;
    }
    const prev = this.tokens[this.cursorPos - 1];
    let unit, removeCount;
    if (prev && prev.type === 'number') {
      unit = { type: 'number', value: prev.value };
      removeCount = 1;
    } else {
      unit = { type: 'number', value: '0' };
      removeCount = 0;
    }
    const at = this.cursorPos - removeCount;
    this.tokens.splice(at, removeCount,
      { type: 'lparen' },
      unit,
      { type: 'operator', value: 'mixed' },
      { type: 'lparen' }, { type: 'rparen' }, // numerator box
      { type: 'operator', value: 'frac' },
      { type: 'lparen' }, { type: 'rparen' }, // denominator box
      { type: 'rparen' }
    );
    this.cursorPos = at + 4; // inside the numerator parens: ( U mixed ( ‸ ) …
    this._notify();
  }

  _inputParen(which) {
    if (this.error) this.clear();
    if (which === '(') {
      if (this.justCalculated) {
        this.tokens = []; this.result = null; this.justCalculated = false; this.cursorPos = 0;
      }
      this.tokens.splice(this.cursorPos, 0, { type: 'lparen' });
      this.cursorPos++;
    } else {
      // Step over an existing ) immediately after cursor (e.g. auto-inserted by _inputFrac)
      const next = this.tokens[this.cursorPos];
      if (next && next.type === 'rparen') {
        this.cursorPos++;
        this._notify();
        return;
      }
      // Only allow closing if there's an unmatched open paren to the left of cursor
      const openLeft = this.tokens.slice(0, this.cursorPos).reduce(
        (n, t) => t.type === 'lparen' ? n + 1 : t.type === 'rparen' ? n - 1 : n, 0
      );
      if (openLeft <= 0) return;
      this.tokens.splice(this.cursorPos, 0, { type: 'rparen' });
      this.cursorPos++;
    }
    this._notify();
  }

  _inputDecimal() {
    if (this.error) this.clear();
    if (this.justCalculated) {
      this.tokens = [{ type: 'number', value: '0.' }];
      this.result = null; this.justCalculated = false; this.cursorPos = 1;
      this._notify();
      return;
    }
    if (this._editNumberAtCursor('.')) return;
    const prev = this.tokens[this.cursorPos - 1];
    if (prev && prev.type === 'number') {
      if (!prev.value.includes('.')) prev.value += '.';
    } else {
      this.tokens.splice(this.cursorPos, 0, { type: 'number', value: '0.' });
      this.cursorPos++;
    }
    this._notify();
  }

  _inputNegative() {
    if (this.error) this.clear();

    if (this.justCalculated) {
      this.tokens = [{ type: 'unary-minus' }, { type: 'constant', value: 'Ans' }];
      this.result = null; this.justCalculated = false; this.cursorPos = 2;
      this._notify();
      return;
    }

    const prev = this.tokens[this.cursorPos - 1];
    if (prev && prev.type === 'number') {
      const start = this.cursorPos - 1;
      if (this.tokens[start - 1]?.type === 'unary-minus') {
        this.tokens.splice(start - 1, 1);
        this.cursorPos--;
      } else {
        this.tokens.splice(start, 0, { type: 'unary-minus' });
        this.cursorPos++;
      }
      this._notify();
      return;
    }
    this.tokens.splice(this.cursorPos, 0, { type: 'unary-minus' });
    this.cursorPos++;
    this._notify();
  }

  _inputSquared() {
    this._inputPostfix('square');
  }

  _inputInverse() {
    this._inputPostfix('inverse');
  }

  _inputExponent() {
    if (this.justCalculated) {
      this.tokens = [{ type: 'constant', value: 'Ans' }];
      this.result = null; this.justCalculated = false; this.cursorPos = 1;
    }
    this.tokens.splice(this.cursorPos, 0,
      { type: 'operator', value: '*' },
      { type: 'number', value: '10' },
      { type: 'operator', value: '^' }
    );
    this.cursorPos += 3;
    this._notify();
  }

  _inputPostfix(name) {
    if (this.justCalculated) {
      this.tokens = [{ type: 'constant', value: 'Ans' }];
      this.result = null; this.justCalculated = false; this.cursorPos = 1;
    }
    const prev = this.tokens[this.cursorPos - 1];
    if (!prev) return;
    const validPrev = prev.type === 'number' || prev.type === 'rparen' || prev.type === 'constant' || prev.type === 'postfix-function';
    if (!validPrev) return;
    this.tokens.splice(this.cursorPos, 0, { type: 'postfix-function', value: name });
    this.cursorPos++;
    this._notify();
  }

  // ----- Calculator operations -----

  _toggleFracDisplay() {
    this.fracDisplay = this.presentation === 'decimal' || (!this.presentation && !this.fracDisplay);
    this.presentation = null;
    if (this.justCalculated && this.history.length) {
      Object.assign(this.history[this.history.length - 1], { fracDisplay: this.fracDisplay, presentation: null });
    }
    this._notify();
  }

  _toggleHyp() {
    this.hypActive = !this.hypActive;
    this._notify();
  }

  _inputXRoot() {
    if (this.error) this.clear();
    if (this.justCalculated || !this.tokens.length) {
      this.tokens = [{ type: 'constant', value: 'Ans' }];
      this.result = null; this.justCalculated = false; this.cursorPos = 1;
    }
    const index = this.tokens[this.cursorPos - 1];
    if (!index || !['number', 'constant', 'rparen', 'postfix-function'].includes(index.type)) return;
    this.tokens.splice(this.cursorPos, 0,
      { type: 'operator', value: 'nthroot' },
      { type: 'lparen' },
      { type: 'rparen' },
    );
    this.cursorPos += 2;
    this._notify();
  }

  _calculate() {
    if (this.error) { this.error = null; this._notify(); return; }
    if (!this.tokens.length) return;

    // Auto-close open parens
    const toks = [...this.tokens];
    const openCount = this._countOpenParens();
    for (let i = 0; i < openCount; i++) toks.push({ type: 'rparen' });

    try {
      const value  = Evaluator.evaluate(toks, this.angleMode, this.ans, this.memory, this.printMode);
      const result = Evaluator.formatResult(value);

      let end = toks.length - 1;
      while (end >= 0 && toks[end].type === 'rparen') end--;
      const percent = end >= 0 && toks[end].value === 'topercent';
      const dmsMode = end >= 0 && toks[end].value === 'toDms' ? this.angleMode : null;
      const presentation = this._resultPresentation(toks, end, value);
      this.history.push({
        tokens: JSON.parse(JSON.stringify(this.tokens)), result, rawValue: value, percent, dmsMode, presentation,
        printMode: this.printMode, notation: this.notation, decimalPlaces: this.decimalPlaces,
        fracDisplay: this.fracDisplay, fracMixed: this.fracMixed,
      });
      if (this.history.length > 50) this.history.shift();
      this.historyIndex   = -1;
      this.ans            = String(value);
      this.result         = result;
      this.rawValue       = value;
      this.resultIsPercent = percent;
      this.resultDmsMode = dmsMode;
      this.presentation = presentation;
      this.error          = null;
      this.openParenCount = 0;
      this.cursorPos      = this.tokens.length;
      this.justCalculated = true;
    } catch (e) {
      this.error    = (e instanceof CalcError) ? e.type : 'SYNTAX ERROR';
      this.result   = null;
      this.rawValue = null;
    }
    this._notify();
  }

  clear() {
    this.tokens         = [];
    this.result         = null;
    this.rawValue       = null;
    this.error          = null;
    this.openParenCount = 0;
    this.cursorPos      = 0;
    this.numberOffset   = null;
    this.insertActive   = false;
    this.justCalculated = false;
    this.historyIndex   = -1;
    this.historyDraft   = null;
    this.resultIsPercent = false;
    this.presentation = null;
    this.resultDmsMode  = null;
    this._notify();
  }

  _clearKey() {
    if (this.error) {
      this.error = null;
      this._notify();
    } else if (this.tokens.length === 0 && this.history.length) {
      this._navigateHistory('up');
    } else {
      this.clear();
    }
  }

  _delete() {
    if (this.error) { this.error = null; this._notify(); return; }
    if (this.justCalculated) { this.clear(); return; }
    if (this.numberOffset !== null) {
      const token = this.tokens[this.cursorPos];
      const offset = this.numberOffset;
      token.value = token.value.slice(0, offset) + token.value.slice(offset + 1);
      if (offset >= token.value.length) {
        this.numberOffset = null;
        this.cursorPos++;
      }
      this._notify();
      return;
    }
    const enclosed = this._enclosingParens(this.cursorPos);
    if (enclosed && enclosed.open + 1 === enclosed.close &&
        this._removeEmptyFractionBox(enclosed)) return;

    const current = this.tokens[this.cursorPos];
    if (current?.type === 'number' && current.value.length > 1) {
      current.value = current.value.slice(1);
      this._notify();
      return;
    }
    if (current && !['lparen', 'rparen'].includes(current.type)) {
      const withOpening = current.type === 'function' && this.tokens[this.cursorPos + 1]?.type === 'lparen';
      this.tokens.splice(this.cursorPos, withOpening ? 2 : 1);
      this._notify();
      return;
    }
    if (this.cursorPos === 0) return;

    const prev = this.tokens[this.cursorPos - 1];

    if (prev.type === 'number' && prev.value.length > 1) {
      prev.value = prev.value.slice(0, -1);
    } else if (prev.type === 'lparen') {
      const prevPrev = this.tokens[this.cursorPos - 2];
      if (prevPrev && prevPrev.type === 'function') {
        this.tokens.splice(this.cursorPos - 2, 2);
        this.cursorPos -= 2;
      } else {
        this.tokens.splice(this.cursorPos - 1, 1);
        this.cursorPos--;
      }
    } else if (prev.type === 'function') {
      // Cursor is between function and its lparen — remove both together
      const nextTok = this.tokens[this.cursorPos];
      if (nextTok && nextTok.type === 'lparen') {
        this.tokens.splice(this.cursorPos - 1, 2);
      } else {
        this.tokens.splice(this.cursorPos - 1, 1);
      }
      this.cursorPos--;
    } else {
      this.tokens.splice(this.cursorPos - 1, 1);
      this.cursorPos--;
    }
    this._notify();
  }

  _removeEmptyFractionBox({ open, close }) {
    const tokens = this.tokens;
    if (tokens[open - 1]?.value !== 'frac' || tokens[open - 2]?.type !== 'rparen') return false;
    const numerator = this._enclosingParens(open - 2);
    if (!numerator || numerator.close !== open - 2) return false;

    const wrapper = this._enclosingParens(numerator.open);
    const mixed = wrapper && wrapper.close === close + 1 && tokens[numerator.open - 1]?.value === 'mixed';
    const kept = mixed ? [tokens[wrapper.open + 1]] : tokens.slice(numerator.open + 1, numerator.close);
    const start = mixed ? wrapper.open : numerator.open;
    const end = mixed ? wrapper.close : close;
    tokens.splice(start, end - start + 1, ...kept);
    this.cursorPos = start + kept.length;
    this._notify();
    return true;
  }

  _startInsertion() {
    if (this.justCalculated) return;
    this.insertActive = true;
    this._notify();
  }

  _editNumberAtCursor(character) {
    const token = this.tokens[this.cursorPos];
    if (token?.type !== 'number') { this.insertActive = false; return false; }
    const offset = this.numberOffset ?? 0;
    const insert = this.insertActive;
    this.insertActive = false;
    if (character === '.' && token.value.includes('.') && (insert || token.value[offset] !== '.')) return true;
    token.value = token.value.slice(0, offset) + character + token.value.slice(offset + (insert ? 0 : 1));
    if (offset + 1 < token.value.length) this.numberOffset = offset + 1;
    else {
      this.numberOffset = null;
      this.cursorPos++;
    }
    this._notify();
    return true;
  }

  // ----- Mode / navigation -----

  _on() {
    this.isOff = false;
    this.clear();
  }

  _off() {
    this._quit();
    this.isOff = true;
    this.clear();
  }

  _toggleSecond() {
    this._setSecond(!this.secondActive);
    this._notify();
  }

  _setSecond(active) {
    this.secondActive = active;
    if (!this.displayManager) return;
    document.body.classList.toggle('second-active', active);
    const btn = document.getElementById('secondBtn');
    if (btn) btn.classList.toggle('active', active);
  }

  _quit() {
    this.menuState = null;
    this.dataTools?.close();
    if (this.constantDraft) {
      Object.assign(this, this.constantDraft);
      this.constantDraft = null;
    }
    this._notify();
  }

  _changeContrast(direction) {
    this.contrast = Math.max(-3, Math.min(3, this.contrast + direction));
    this._notify();
  }

  _captureEntry() {
    return Object.fromEntries(['tokens', 'result', 'rawValue', 'resultIsPercent', 'resultDmsMode', 'presentation', 'error', 'cursorPos', 'numberOffset', 'insertActive',
      'justCalculated', 'openParenCount'].map(key => [key, this[key]]));
  }

  _restoreHistoryDraft() {
    if (!this.historyDraft) return;
    Object.assign(this, this.historyDraft);
    this.historyDraft = null;
    this.historyIndex = -1;
  }

  _navigateHistory(dir) {
    if (!this.history.length) return;

    if (!this.historyDraft) this.historyDraft = this._captureEntry();

    if (dir === 'up') {
      if (this.historyIndex < this.history.length - 1) this.historyIndex++;
    } else {
      if (this.historyIndex > -1) this.historyIndex--;
    }

    if (this.historyIndex === -1) {
      this._restoreHistoryDraft();
    } else {
      const entry   = this.history[this.history.length - 1 - this.historyIndex];
      this.tokens   = JSON.parse(JSON.stringify(entry.tokens));
      this.result   = entry.result;
      this.rawValue = entry.rawValue ?? Number(entry.result);
      this.resultIsPercent = Boolean(entry.percent);
      this.resultDmsMode = entry.dmsMode ?? null;
      this.presentation = entry.presentation ?? null;
      this.error = null;
      this.openParenCount = this._countOpenParens();
      this.cursorPos = this.tokens.length;
      this.numberOffset = null;
      this.insertActive = false;
      this.justCalculated = false;
    }
    this._notify();
  }

  _pasteHistory() {
    const entry = this.tokens;
    for (let missing = this._countOpenParens(); missing > 0; missing--) entry.push({ type: 'rparen' });
    this._restoreHistoryDraft();
    if (this.justCalculated) this.clear();
    this.tokens.splice(this.cursorPos, 0, ...entry);
    this.cursorPos += entry.length;
    this.openParenCount = this._countOpenParens();
    this._notify();
  }

  _moveToBoundary(position) {
    if (this.justCalculated) return;
    this.cursorPos = position;
    this.numberOffset = null;
    this.insertActive = false;
    this._notify();
  }

  _toggleConstantOperation() {
    if (this.constantOperation || this.constantDraft) {
      this.constantOperation = null;
      this._quit();
      return;
    }
    this.constantDraft = this._captureEntry();
    this.clear();
    this.tokens = [{ type: 'constant', value: 'Ans' }];
    this.cursorPos = 1;
    this._notify();
  }

  _runCalculation() {
    if (this.historyDraft) { this._pasteHistory(); return; }
    if (this.constantDraft) {
      if (this.tokens[0]?.value !== 'Ans' || this.tokens.length < 3) {
        this.error = 'SYNTAX ERROR';
        this._notify();
        return;
      }
      const operation = this.tokens.slice(1);
      this._quit();
      this.constantOperation = operation;
      this._notify();
      return;
    }
    if (this.constantOperation && !this.error) {
      const args = this.justCalculated || !this.tokens.length ? [{ type: 'constant', value: 'Ans' }] : [...this.tokens];
      if (!this.justCalculated && this.tokens.length) {
        for (let count = this._countOpenParens(); count > 0; count--) args.push({ type: 'rparen' });
      }
      this.tokens = [{ type: 'lparen' }, ...args, { type: 'rparen' }, ...this.constantOperation.map(token => ({ ...token }))];
      this.cursorPos = this.tokens.length;
    }
    this._calculate();
  }

  _displayDecimal() {
    if (this.rawValue === null || (this.notation === 'NORM' && this.decimalPlaces === null)) return this.result;
    if (this.notation === 'NORM') return this.rawValue.toFixed(this.decimalPlaces);
    if (this.notation === 'SCI' || this.rawValue === 0) {
      return this.rawValue.toExponential(this.decimalPlaces ?? 9).replace('e+', 'E').replace('e', 'E');
    }
    const power = Number(this.rawValue.toExponential().split('e')[1]);
    let exponent = Math.floor(power / 3) * 3;
    let coefficient = Number(this.rawValue.toExponential().split('e')[0]) * 10 ** (power - exponent);
    const places = this.decimalPlaces ?? Math.max(0, 9 - (power - exponent));
    if (Number(coefficient.toFixed(places)) >= 1000 || Number(coefficient.toFixed(places)) <= -1000) {
      coefficient /= 1000;
      exponent += 3;
    }
    return coefficient.toFixed(places) + 'E' + exponent;
  }

  // ----- Cursor -----

  _cursorLeft() {
    if (this.justCalculated) return;
    if (this.numberOffset !== null) {
      this.numberOffset = this.numberOffset > 1 ? this.numberOffset - 1 : null;
    } else if (this.cursorPos > 0) {
      const previous = this.tokens[--this.cursorPos];
      if (previous.type === 'number' && previous.value.length > 1) this.numberOffset = previous.value.length - 1;
    }
    this.insertActive = false;
    this._notify();
  }

  _cursorRight() {
    if (this.justCalculated) return;
    if (this.cursorPos >= this.tokens.length) return;
    this.insertActive = false;
    const current = this.tokens[this.cursorPos];
    if (current.type === 'number' && (this.numberOffset ?? 0) + 1 < current.value.length) {
      this.numberOffset = (this.numberOffset ?? 0) + 1;
      this._notify();
      return;
    }
    this.numberOffset = null;
    const t = this.tokens, p = this.cursorPos;
    // Exiting a mixed number: its denominator ) is followed by the wrapper ) — skip both.
    if (t[p] && t[p].type === 'rparen' && t[p + 1] && t[p + 1].type === 'rparen') {
      const den = this._enclosingParens(p);
      if (den && den.close === p && t[den.open - 1] &&
          t[den.open - 1].type === 'operator' && t[den.open - 1].value === 'frac') {
        const outer = this._enclosingParens(den.open);
        if (outer && outer.close === p + 1 && t[outer.open + 2] &&
            t[outer.open + 2].type === 'operator' && t[outer.open + 2].value === 'mixed') {
          this.cursorPos = p + 2;
          this._notify();
          return;
        }
      }
    }
    this.cursorPos++;
    this._notify();
  }

  // ----- Fraction-template caret moves (▼ numerator→denominator, ▲ denominator→numerator) -----

  // Innermost parenthesised group enclosing the caret, or null.
  _enclosingParens(pos) {
    const t = this.tokens;
    const stack = [];
    let best = null;
    for (let j = 0; j < t.length; j++) {
      if (t[j].type === 'lparen') stack.push(j);
      else if (t[j].type === 'rparen') {
        const i = stack.pop();
        if (i != null && i < pos && pos <= j && (!best || i > best.open)) best = { open: i, close: j };
      }
    }
    return best;
  }

  // ▼ from a fraction numerator into its denominator. Returns true if it moved.
  _fracDown() {
    if (this.justCalculated) return false;
    const t = this.tokens;
    const enc = this._enclosingParens(this.cursorPos);
    if (!enc) return false;
    const c = enc.close;
    if (t[c + 1] && t[c + 1].type === 'operator' && t[c + 1].value === 'frac' &&
        t[c + 2] && t[c + 2].type === 'lparen') {
      this.cursorPos = c + 3; // just inside the denominator parens
      this._notify();
      return true;
    }
    return false;
  }

  // ▲ from a fraction denominator back into its numerator. Returns true if it moved.
  _fracUp() {
    if (this.justCalculated) return false;
    const t = this.tokens;
    const enc = this._enclosingParens(this.cursorPos);
    if (!enc) return false;
    const o = enc.open;
    if (t[o - 1] && t[o - 1].type === 'operator' && t[o - 1].value === 'frac' &&
        t[o - 2] && t[o - 2].type === 'rparen') {
      this.cursorPos = o - 2; // end of the numerator, before its closing paren
      this._notify();
      return true;
    }
    return false;
  }

  _countOpenParens() {
    return this.tokens.reduce(
      (n, t) => t.type === 'lparen' ? n + 1 : t.type === 'rparen' ? n - 1 : n, 0
    );
  }

  // ----- New features -----

  _inputFormatConversion(name) {
    const previous = this.justCalculated ? this.presentation ?? (this.fracDisplay ? 'exact' : 'decimal') : null;
    const before = this.justCalculated ? 1 : this.cursorPos;
    this._inputPostfix(name);
    if (this.cursorPos > before) this.tokens[this.cursorPos - 1].presentation = previous;
  }

  _resultPresentation(tokens, end, value) {
    const decimalInput = tokens.some(token => token.type === 'number' && /[.eE]/.test(token.value));
    const conversion = tokens[end];
    if (conversion?.value === 'fractionDecimal') {
      if ((Evaluator.toFraction(value)?.d ?? 1) <= 1) return conversion.presentation ?? null;
      const previous = conversion.presentation ?? (decimalInput ? 'decimal' : 'exact');
      return previous === 'decimal' ? 'fraction' : 'decimal';
    }
    if (conversion?.value === 'improperMixed') return conversion.presentation === 'mixed' ? 'fraction' : 'mixed';
    return decimalInput ? 'decimal' : null;
  }

  _toPercent() {
    if (this.error) return;
    const convertingResult = this.justCalculated;
    this._inputPostfix('topercent');
    if (convertingResult) this._calculate();
  }

  _inputComma() {
    if (this.error) this.clear();
    this.tokens.splice(this.cursorPos, 0, { type: 'comma' });
    this.cursorPos++;
    this._notify();
  }

  // For two-arg functions where the preceding expression is the first argument (nPr, nCr).
  _inputBinaryFunc(name) {
    if (this.error) this.clear();
    if (this.justCalculated) {
      this.tokens = [{ type: 'constant', value: 'Ans' }];
      this.result = null; this.justCalculated = false; this.cursorPos = 1;
    }
    const prev = this.tokens[this.cursorPos - 1];
    if (!prev || !['number', 'constant', 'rparen', 'postfix-function'].includes(prev.type)) {
      this._inputFunction(name);
      return;
    }
    if (name === 'nPr' || name === 'nCr') {
      this._inputOperator(name);
      return;
    }
    let start = Evaluator._operandStart(this.tokens, this.cursorPos);
    if (this.tokens[start - 1]?.type === 'unary-minus') start--;
    const first = this.tokens.slice(start, this.cursorPos);
    this.tokens.splice(start, first.length,
      { type: 'function', value: name },
      { type: 'lparen' },
      ...first,
      { type: 'comma' },
      { type: 'rparen' },
    );
    this.cursorPos += 3;
    this._notify();
  }

  _openPrbMenu() {
    this._openTabs('prb', [
      { title: 'PRB', items: [
        { label: 'nPr',      action: () => this._inputBinaryFunc('nPr') },
        { label: 'nCr',      action: () => this._inputBinaryFunc('nCr') },
        { label: '!',        action: () => this._inputPostfix('factorial') },
      ] },
      { title: 'RAND', items: [
        { label: 'rand',     action: () => this._inputConstant('rand') },
        { label: 'randInt(', action: () => this._inputFunction('randint') },
      ] },
    ]);
  }

  _openTabs(type, tabs) {
    this.menuState = { type, tabs, tabIndex: 0, selected: 0, ...tabs[0] };
    this._notify();
  }

  _openModeMenu() {
    const settings = [
      ['angleMode', 'Angle', ['DEG', 'RAD', 'GRAD']],
      ['notation', 'Notation', ['NORM', 'SCI', 'ENG']],
      ['decimalPlaces', 'Décimales', [null, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]],
      ['printMode', 'Affichage', ['CLASSIC', 'MATHPRINT']],
    ];
    this._openTabs('mode', settings.map(([field, title, values]) => ({
      title,
      field,
      values,
      items: values.map(value => ({
        label: (this[field] === value ? '✓ ' : '') + (value ?? 'FLOAT'),
        action: () => { this[field] = value; },
      })),
    })));
    this.menuState.selected = settings[0][2].indexOf(this.angleMode);
    this._notify();
  }

  _confirm(title, action, noFirst = false) {
    const yes = { label: 'Oui', action };
    const no = { label: 'Non', action: () => {} };
    this.menuState = { type: 'confirm', title, items: noFirst ? [no, yes] : [yes, no], selected: 0 };
    this._notify();
  }

  _clearVariables() {
    for (const key of Object.keys(this.memory)) this.memory[key] = 0;
  }

  _reset() {
    this.dataTools?.reset();
    this._setSecond(false);
    const { displayManager, secondScreen, dataTools } = this;
    Object.assign(this, new Calculator(), { displayManager, secondScreen, dataTools });
  }

  _selectVariable() {
    const names = Object.keys(this.memory);
    const last = this.variablePos;
    if (last !== null && last === this.cursorPos - 1 && names.includes(this.tokens[last]?.value)) {
      this.tokens[last].value = names[(names.indexOf(this.tokens[last].value) + 1) % names.length];
      this._notify();
    } else {
      this._inputConstant(names[0]);
      this.variablePos = this.cursorPos - 1;
    }
  }

  _currentValue() {
    if (this.justCalculated && this.rawValue !== null) return this.rawValue;
    if (!this.tokens.length) return Number(this.ans);
    const tokens = [...this.tokens];
    for (let missing = this._countOpenParens(); missing > 0; missing--) tokens.push({ type: 'rparen' });
    return Evaluator.evaluate(tokens, this.angleMode, this.ans, this.memory, this.printMode);
  }

  _openStoMenu() {
    const vars = Object.keys(this.memory);
    this.menuState = {
      type: 'sto',
      title: 'STO→',
      items: vars.map(v => ({
        label: v,
        action: () => {
          try { this.memory[v] = this._currentValue(); }
          catch (error) { this.error = error instanceof CalcError ? error.type : 'SYNTAX ERROR'; }
        },
      })),
      selected: 0,
    };
    this._notify();
  }

  _openRclMenu() {
    const vars = Object.keys(this.memory);
    this.menuState = {
      type: 'rcl',
      title: 'RCL',
      items: vars.map(v => ({
        label: v + '=' + Evaluator.formatResult(this.memory[v]),
        action: () => this._insertValue(this.memory[v]),
      })),
      selected: 0,
    };
    this._notify();
  }

  _insertValue(value) {
    if (this.error || this.justCalculated) this.clear();
    this.tokens.splice(this.cursorPos++, 0, { type: 'number', value: String(value) });
    this._notify();
  }

  _openAngleMenu() {
    this._openTabs('angle', [
      { title: 'DMS', items: [
        { label: '°',      action: () => this._inputPostfix('angleDeg') },
        { label: '′',      action: () => this._inputPostfix('angleMin') },
        { label: '″',      action: () => this._inputPostfix('angleSec') },
        { label: 'r',      action: () => this._inputPostfix('angleRad') },
        { label: 'g',      action: () => this._inputPostfix('angleGrad') },
        { label: '→DMS',   action: () => this._inputDms() },
      ] },
      { title: 'R↔P', items: [
        { label: 'R▶Pr(',  action: () => this._inputFunction('R_Pr') },
        { label: 'R▶Pθ(',  action: () => this._inputFunction('R_Pt') },
        { label: 'P▶Rx(',  action: () => this._inputFunction('P_Rx') },
        { label: 'P▶Ry(',  action: () => this._inputFunction('P_Ry') },
      ] },
    ]);
  }

  _inputDms() {
    if (this.justCalculated && this.rawValue !== null) {
      this.tokens = [{ type: 'number', value: String(this.rawValue) }];
      this.cursorPos = 1;
      this.justCalculated = false;
      this.result = null;
    }
    this._inputPostfix('toDms');
  }

  _openMathMenu() {
    this.menuState = {
      type: 'math',
      title: 'MATH',
      items: [
        { label: 'int÷',       action: () => this._inputOperator('int/') },
        { label: 'Simp',       action: () => this._simpFraction() },
        { label: 'gcd(',       action: () => this._inputBinaryFunc('gcd') },
        { label: 'lcm(',       action: () => this._inputBinaryFunc('lcm') },
        { label: 'round(',     action: () => this._inputBinaryFunc('round') },
        { label: 'iPart(',     action: () => this._inputFunction('iPart') },
        { label: 'fPart(',     action: () => this._inputFunction('fPart') },
        { label: 'min(',       action: () => this._inputBinaryFunc('min') },
        { label: 'max(',       action: () => this._inputBinaryFunc('max') },
        { label: 'remainder(', action: () => this._inputBinaryFunc('remainder') },
      ],
      selected: 0,
    };
    this._notify();
  }

  _simpFraction() {
    if (this.rawValue !== null) {
      const frac = Evaluator.toFraction(this.rawValue);
      if (frac && frac.d > 1) {
        this.fracDisplay = true;
        this._notify();
        return;
      }
    }
    // If no fraction result, treat as no-op
    this._notify();
  }

  _handleMenuKey(action, raw) {
    const menu = this.menuState;
    if (menu.type === 'mode') {
      if (action === 'up' || action === 'down') {
        const step = action === 'down' ? 1 : -1;
        menu.tabIndex = Math.max(0, Math.min(menu.tabs.length - 1, menu.tabIndex + step));
        Object.assign(menu, menu.tabs[menu.tabIndex]);
        menu.selected = menu.values.indexOf(this[menu.field]);
        this._notify();
        return;
      }
      if (action === 'left' || action === 'right') {
        const step = action === 'right' ? 1 : -1;
        menu.selected = Math.max(0, Math.min(menu.items.length - 1, menu.selected + step));
        this._notify();
        return;
      }
      if (action === 'calculate') {
        this[menu.field] = menu.values[menu.selected];
        menu.items.forEach((item, index) => {
          item.label = (index === menu.selected ? '✓ ' : '') + (menu.values[index] ?? 'FLOAT');
        });
        this._notify();
        return;
      }
    }
    if (menu.tabs && (action === 'left' || action === 'right')) {
      const step = action === 'right' ? 1 : -1;
      menu.tabIndex = (menu.tabIndex + step + menu.tabs.length) % menu.tabs.length;
      Object.assign(menu, menu.tabs[menu.tabIndex], { selected: 0 });
      this._notify();
      return;
    }
    // Number key 1-N: select and execute
    if (!action && raw) {
      const idx = parseInt(raw) - 1;
      if (idx >= 0 && idx < menu.items.length) {
        this.menuState = null;
        menu.items[idx].action();
        this._notify();
        return;
      }
    }
    if (action === 'up')   { menu.selected = Math.max(0, menu.selected - 1); this._notify(); return; }
    if (action === 'down') { menu.selected = Math.min(menu.items.length - 1, menu.selected + 1); this._notify(); return; }
    if (action === 'calculate') {
      const item = menu.items[menu.selected];
      this.menuState = null;
      item.action();
      this._notify();
      return;
    }
    // Any other key: close menu, then process key
    this.menuState = null;
    this._notify();
    if (action !== 'clear') this.handleKey(action, raw);
  }

  // ----- Notification -----

  _notify() {
    if (this.displayManager) this.displayManager.update(this);
    if (this.secondScreen)   this.secondScreen.update();
  }
}

// ============================================================
// SECTION 4: DisplayManager
// ============================================================

class DisplayManager {
  constructor() {
    this.els = {
      indicators: document.getElementById('indicatorsDisplay'),
      screen:     document.getElementById('screen'),
      history:    document.getElementById('historyDisplay'),
      historyExpression: document.getElementById('historyExpression'),
      historyResult: document.getElementById('historyResult'),
      previous:   document.getElementById('previousDisplay'),
      main:       document.getElementById('mainDisplay'),
    };
  }

  update(calc) {
    const { main, previous, indicators } = this.els;
    const dataView = calc.dataTools?.active && !calc.menuState;
    const multiView = !calc.isOff && !dataView && !calc.menuState;
    this.els.screen.classList.toggle('multiview', multiView);
    this.els.screen.classList.toggle('history-selected', multiView && calc.historyIndex >= 0);
    this._renderHistory(calc, multiView);
    if (main.style) {
      main.style.fontSize = dataView ? '0.83em' : '';
      previous.style.whiteSpace = dataView ? 'pre-wrap' : calc.menuState ? 'normal' : '';
      previous.style.textAlign = dataView ? 'left' : '';
      previous.style.fontFamily = dataView ? 'monospace' : '';
      if (indicators.parentElement) indicators.parentElement.style.filter =
        calc.contrast ? `contrast(${1 + calc.contrast * 0.12})` : '';
    }
    if (calc.isOff) {
      this.els.indicators.innerHTML = '';
      this.els.previous.textContent = '';
      this.els.main.textContent     = '';
      this.els.main.classList.remove('error');
      return;
    }
    if (dataView) {
      const screen = calc.dataTools.render();
      indicators.textContent = screen.title + (calc.secondActive ? '  2nd' : '');
      previous.textContent = screen.expression;
      main.textContent = screen.result;
      main.classList.toggle('error', Boolean(screen.error));
      return;
    }
    this._renderIndicators(calc);
    this._renderExpression(calc);
    this._renderResult(calc);
  }

  _renderHistory(calc, visible) {
    const { history, historyExpression, historyResult } = this.els;
    // The completed or selected entry already occupies the active two rows.
    const offset = calc.historyIndex >= 0 ? calc.historyIndex + 1 : Number(calc.justCalculated);
    const entry = visible ? calc.history[calc.history.length - 1 - offset] : null;
    history.hidden = !entry;
    if (!entry) {
      historyExpression.textContent = '';
      historyResult.textContent = '';
      return;
    }
    historyExpression.innerHTML = entry.printMode === 'CLASSIC'
      ? Evaluator._esc(this._tokensToString(entry.tokens)) : this._tokensToStringHTML(entry.tokens);
    const view = Object.assign(Object.create(calc), entry, {
      error: null, resultIsPercent: entry.percent, resultDmsMode: entry.dmsMode,
    });
    this._renderResult(view, historyResult);
  }

  _renderIndicators(calc) {
    const badges = [
      { label: 'DEG',  on: calc.angleMode === 'DEG' },
      { label: 'RAD',  on: calc.angleMode === 'RAD' },
      { label: 'GRAD', on: calc.angleMode === 'GRAD' },
      { label: '2nd',  on: calc.secondActive },
      { label: 'HYP',  on: calc.hypActive },
      { label: 'U n/d',on: calc.presentation === 'mixed' || calc.fracMixed },
      { label: 'K',    on: Boolean(calc.constantDraft || calc.constantOperation) },
    ];
    this.els.indicators.innerHTML = badges
      .map(b => `<span class="indicator-badge${b.on ? '' : ' inactive'}">${b.label}</span>`)
      .join('');
  }

  _renderExpression(calc) {
    if (calc.menuState) {
      const m = calc.menuState;
      const names = m.tabs ? m.tabs.map((tab, index) => index === m.tabIndex ? `[${tab.title}]` : tab.title).join('  ') : m.title;
      const html = `<span class="menu-title">${Evaluator._esc(names)}</span> ` +
        m.items.map((item, i) =>
          `<span class="menu-item${i === m.selected ? ' menu-selected' : ''}">${i + 1}:${Evaluator._esc(item.label)}</span>`
        ).join(' ');
      this.els.previous.innerHTML = html;
      return;
    }
    const showCursor = !calc.justCalculated && calc.historyIndex < 0 && !calc.error && !calc.isOff;
    if (calc.printMode === 'CLASSIC') {
      const before = this._tokensToString(calc.tokens.slice(0, calc.cursorPos));
      const after = this._tokensToString(calc.tokens.slice(calc.cursorPos));
      const offset = showCursor ? calc.numberOffset ?? 0 : 0;
      const cursor = showCursor ? '<span class="calc-cursor"></span>' : '';
      this.els.previous.innerHTML = Evaluator._esc(before + after.slice(0, offset)) + cursor + Evaluator._esc(after.slice(offset));
      return;
    }
    const position = showCursor ? calc.cursorPos : -1;
    const state = { used: false, number: showCursor && calc.numberOffset !== null ? calc.tokens[position] : null,
      offset: calc.numberOffset };
    this.els.previous.innerHTML = this._tokensToStringHTML(calc.tokens, position, state);
  }

  _renderResult(calc, el = this.els.main) {
    if (calc.error) {
      el.textContent = calc.error;
      el.classList.add('error');
      return;
    }
    el.classList.remove('error');
    if (calc.result !== null) {
      if (calc.resultDmsMode && calc.rawValue !== null) {
        el.textContent = Evaluator.toDMS(calc.rawValue, calc.resultDmsMode);
        return;
      }
      if (calc.resultIsPercent) {
        el.textContent = `${calc.result}%`;
        return;
      }
      const exact = calc.presentation ? calc.presentation !== 'decimal' : calc.fracDisplay;
      const classic = calc.printMode === 'CLASSIC';
      if (exact && calc.rawValue !== null) {
        const pi = Evaluator.toPiMultiple(calc.rawValue);
        if (pi) {
          if (classic) {
            const numerator = `${pi.sign < 0 ? '−' : ''}${pi.n === 1 ? '' : pi.n}π`;
            el.textContent = pi.d === 1 ? numerator : `${numerator}/${pi.d}`;
          } else el.innerHTML = Evaluator.formatPiHTML(pi);
          return;
        }
        const sq = Evaluator.toSqrtForm(calc.rawValue);
        if (sq) {
          if (classic) {
            const numerator = `${sq.sign < 0 ? '−' : ''}${sq.n === 1 ? '' : sq.n}√(${sq.m})`;
            el.textContent = sq.d ? `${numerator}/${sq.d}` : numerator;
          } else el.innerHTML = Evaluator.formatSqrtHTML(sq);
          return;
        }
        let frac = Evaluator.toFraction(calc.rawValue);
        if (frac && frac.d > 1) {
          if (calc.presentation !== 'mixed' && !calc.fracMixed && frac.whole !== 0) {
            const impN = frac.whole * frac.d + frac.n;
            frac = { ...frac, whole: 0, n: impN };
          }
          if (classic) el.textContent = Evaluator.formatFraction(frac);
          else el.innerHTML = Evaluator.formatFractionHTML(frac);
          return;
        }
      }
      el.textContent = calc._displayDecimal();
      return;
    }
    el.textContent = '';
  }

  // Like _tokensToString but outputs HTML, rendering frac/sqrt/cbrt/^ specially.
  // cursorIdx: token index where the blinking cursor should appear (-1 = no cursor).
  // state: shared mutable object { used: false } so cursor is emitted exactly once.
  _tokensToStringHTML(tokens, cursorIdx = -1, state = null) {
    const s   = state || { used: false };
    const e   = Evaluator._esc;
    const cur = () => { s.used = true; return '<span class="calc-cursor"></span>'; };
    const parts = [];
    let i = 0;

    const findMatchingRparen = (startIdx) => {
      let depth = 0;
      for (let j = startIdx; j < tokens.length; j++) {
        if (tokens[j].type === 'lparen') depth++;
        else if (tokens[j].type === 'rparen') { depth--; if (depth === 0) return j; }
      }
      return -1;
    };

    // Returns the last token index (inclusive) of the rendering group starting at startIdx.
    // A group is: a single number/constant, a function call func(...), a parenthesised expression,
    // or a unary-minus followed by one of those.
    const groupEndIdx = (startIdx) => {
      const gt = tokens[startIdx];
      if (!gt) return startIdx - 1;
      if (gt.type === 'number' || gt.type === 'constant') return startIdx;
      if (gt.type === 'unary-minus') {
        const r = groupEndIdx(startIdx + 1);
        return r >= startIdx + 1 ? r : startIdx;
      }
      if (gt.type === 'function') {
        const gn = tokens[startIdx + 1];
        if (gn && gn.type === 'lparen') {
          const close = findMatchingRparen(startIdx + 1);
          return close !== -1 ? close : tokens.length - 1;
        }
        return startIdx;
      }
      if (gt.type === 'lparen') {
        const close = findMatchingRparen(startIdx);
        return close !== -1 ? close : tokens.length - 1;
      }
      return startIdx;
    };

    // Returns cursorIdx adjusted for a sub-slice starting at offset, or -1 if outside.
    const innerCursor = (offset, len) => {
      const rel = cursorIdx - offset;
      return (rel >= 0 && rel <= len) ? rel : -1;
    };

    while (i < tokens.length) {
      const t  = tokens[i];
      if (!s.used && s.number === t && t.type === 'number') {
        parts.push(e(t.value.slice(0, s.offset)) + cur() + e(t.value.slice(s.offset)));
        i++;
        continue;
      }
      if (!s.used && !s.number && i === cursorIdx) parts.push(cur());
      const n1 = tokens[i + 1];
      const n2 = tokens[i + 2];

      // Mixed number: ( U mixed (n) frac (d) ) → render unit adjacent to the stacked fraction
      if (t.type === 'lparen') {
        const close = findMatchingRparen(i);
        if (close !== -1) {
          const uEnd = groupEndIdx(i + 1);
          const mtok = tokens[uEnd + 1];
          if (mtok && mtok.type === 'operator' && mtok.value === 'mixed') {
            let uSlice = tokens.slice(i + 1, uEnd + 1), uOff = i + 1;
            if (uSlice.length >= 2 && uSlice[0].type === 'lparen' &&
                uSlice[uSlice.length - 1].type === 'rparen') { uSlice = uSlice.slice(1, -1); uOff = i + 2; }
            const fStart  = uEnd + 2;                      // start of the (n) frac (d) part
            const fSlice  = tokens.slice(fStart, close);   // up to (not incl.) outer )
            const unitHtml = this._tokensToStringHTML(uSlice, innerCursor(uOff, uSlice.length), s);
            const midCur   = (!s.used && cursorIdx === uEnd + 1) ? cur() : '';
            const fracHtml = this._tokensToStringHTML(fSlice, innerCursor(fStart, fSlice.length), s);
            parts.push(`<span class="mixed-num">${unitHtml}${midCur}${fracHtml}</span>`);
            i = close + 1;
            continue;
          }
        }
      }

      // Stacked fraction: <group> frac <group>
      // Numerator can be a number, constant, or parenthesised expression
      if (t.type === 'number' || t.type === 'constant' || t.type === 'lparen') {
        const numEnd  = groupEndIdx(i);
        const fracTok = tokens[numEnd + 1];
        if (fracTok && fracTok.type === 'operator' && fracTok.value === 'frac' && tokens[numEnd + 2]) {
          // Numerator slice — strip outer ( ) for clean display
          let numSlice  = tokens.slice(i, numEnd + 1);
          let numOffset = i;
          if (numSlice.length >= 2 &&
              numSlice[0].type === 'lparen' &&
              numSlice[numSlice.length - 1].type === 'rparen') {
            numSlice  = numSlice.slice(1, -1);
            numOffset = i + 1;
          }
          // Denominator slice — strip outer ( ) for clean display
          const denStart = numEnd + 2;
          const denEnd   = groupEndIdx(denStart);
          let denSlice   = tokens.slice(denStart, denEnd + 1);
          let denOffset  = denStart;
          if (denSlice.length >= 2 &&
              denSlice[0].type === 'lparen' &&
              denSlice[denSlice.length - 1].type === 'rparen') {
            denSlice  = denSlice.slice(1, -1);
            denOffset = denStart + 1;
          }
          const numHtml = this._tokensToStringHTML(numSlice, innerCursor(numOffset, numSlice.length), s);
          const denHtml = this._tokensToStringHTML(denSlice, innerCursor(denOffset, denSlice.length), s);
          const midCur  = (!s.used && cursorIdx === numEnd + 1) ? cur() : '';
          parts.push(`<span class="frac-v"><span class="frac-n">${numHtml}</span>${midCur}<span class="frac-d">${denHtml}</span></span>`);
          i = denEnd + 1;
          continue;
        }
      }

      // Lone frac operator
      if (t.type === 'operator' && t.value === 'frac') {
        parts.push('/');
        i++;
        continue;
      }

      if (t.type === 'operator' && t.value === 'nthroot' && n1?.type === 'lparen') {
        const close = findMatchingRparen(i + 1);
        const end = close === -1 ? tokens.length : close;
        const radicand = this._tokensToStringHTML(tokens.slice(i + 2, end), innerCursor(i + 2, end - i - 2), s);
        parts.push(`√<span class="radical-content">${radicand || '&nbsp;'}</span>`);
        i = end + 1;
        continue;
      }

      // ^ → superscript
      if (t.type === 'operator' && t.value === '^') {
        if (n1 && n1.type === 'lparen') {
          const closeIdx = findMatchingRparen(i + 1);
          const endIdx   = closeIdx !== -1 ? closeIdx : tokens.length;
          parts.push(`<sup>${this._tokensToStringHTML(tokens.slice(i + 2, endIdx), innerCursor(i + 2, endIdx - (i + 2)), s)}</sup>`);
          i = endIdx + 1;
          continue;
        } else if (n1 && n1.type === 'unary-minus' && n2 && (n2.type === 'number' || n2.type === 'constant')) {
          const minCur = (!s.used && cursorIdx === i + 1) ? cur() : '';
          const numHtml = this._tokensToStringHTML([n2], innerCursor(i + 2, 1), s);
          parts.push(`<sup>${minCur}−${numHtml}</sup>`);
          i += 3;
          continue;
        } else if (n1 && (n1.type === 'number' || n1.type === 'constant')) {
          parts.push(`<sup>${this._tokensToStringHTML([n1], innerCursor(i + 1, 1), s)}</sup>`);
          i += 2;
          continue;
        } else if (!n1 && !s.used && cursorIdx === i + 1) {
          parts.push(`<sup>${cur()}</sup>`);
          i++;
          continue;
        }
        parts.push('^');
        i++;
        continue;
      }

      // sqrt / cbrt → radical with vinculum (extends to end if no closing paren yet)
      if (t.type === 'function' && (t.value === 'sqrt' || t.value === 'cbrt')) {
        const sym = t.value === 'sqrt' ? '√' : '∛';
        if (n1 && n1.type === 'lparen') {
          const closeIdx = findMatchingRparen(i + 1);
          const endIdx   = closeIdx !== -1 ? closeIdx : tokens.length;
          const inner    = this._tokensToStringHTML(tokens.slice(i + 2, endIdx), innerCursor(i + 2, endIdx - (i + 2)), s);
          parts.push(`${sym}<span class="radical-content">${inner || '&nbsp;'}</span>`);
          i = endIdx + 1;
          continue;
        }
        parts.push(sym);
        i++;
        continue;
      }

      // pow10: render argument as superscript  10²
      if (t.type === 'function' && t.value === 'pow10') {
        if (n1 && n1.type === 'lparen') {
          const closeIdx = findMatchingRparen(i + 1);
          const endIdx   = closeIdx !== -1 ? closeIdx : tokens.length;
          const inner    = this._tokensToStringHTML(tokens.slice(i + 2, endIdx), innerCursor(i + 2, endIdx - (i + 2)), s);
          parts.push(`10<sup>${inner || '&nbsp;'}</sup>`);
          i = endIdx + 1;
          continue;
        }
        parts.push('10^');
        i++;
        continue;
      }

      const label = e(this._tokenToText(t));
      const isRootIndex = ['number', 'constant'].includes(t.type) && n1?.type === 'operator' && n1.value === 'nthroot';
      parts.push(isRootIndex ? `<sup>${label}</sup>` : label);
      i++;
    }

    if (!s.used && !s.number && cursorIdx >= tokens.length) parts.push(cur());
    return parts.join('');
  }

  _tokenToText(t) {
    switch (t.type) {
      case 'number':    return t.value;
      case 'operator':
        switch (t.value) {
          case '*':    return '×';
          case '/':    return '÷';
          case 'frac': return '/';
          case 'mixed': return ' ';
          case 'int/': return ' int÷ ';
          case 'nthroot': return '√';
          case 'nPr': case 'nCr': return ` ${t.value} `;
          default:     return t.value;
        }
      case 'function':
        switch (t.value) {
          case 'asin':  return 'sin⁻¹';
          case 'acos':  return 'cos⁻¹';
          case 'atan':  return 'tan⁻¹';
          case 'asinh': return 'sinh⁻¹';
          case 'acosh': return 'cosh⁻¹';
          case 'atanh': return 'tanh⁻¹';
          case 'exp':   return 'eˣ';
          case 'pow10': return '10^';
          case 'cbrt':  return '∛';
          case 'sqrt':  return '√';
          case 'R_Pr':  return 'R▶Pr';
          case 'R_Pt':  return 'R▶Pθ';
          case 'P_Rx':  return 'P▶Rx';
          case 'P_Ry':  return 'P▶Ry';
          default:      return t.value;
        }
      case 'lparen':           return '(';
      case 'rparen':           return ')';
      case 'comma':            return ',';
      case 'constant':         return t.value;
      case 'unary-minus':      return '−';
      case 'postfix-function':
        switch (t.value) {
          case 'factorial': return '!';
          case 'percent':   return '%';
          case 'topercent': return '→%';
          case 'square':    return '²';
          case 'inverse':   return '⁻¹';
          case 'angleDeg':  return '°';
          case 'angleMin':  return '′';
          case 'angleSec':  return '″';
          case 'angleRad':  return 'ʳ';
          case 'angleGrad': return 'ᵍ';
          case 'toDms':     return '→DMS';
          case 'fractionDecimal': return '→f↔d';
          case 'improperMixed': return '→n/d↔U n/d';
          default:          return t.value;
        }
      default: return '';
    }
  }

  _tokensToString(tokens) {
    return tokens.map(token => this._tokenToText(token)).join('');
  }
}

// ============================================================
// SECTION 5: SecondScreen
// ============================================================

class SecondScreen {
  constructor() {
    this.panel   = document.getElementById('secondScreen');
    this.visible = false;
    this._initDrag();
    this._initToggle();
  }

  show()   { this.panel.classList.remove('hidden'); this.visible = true; this.update(); }
  hide()   { this.panel.classList.add('hidden');    this.visible = false; }
  toggle() { this.visible ? this.hide() : this.show(); }

  update() {
    if (!this.visible) return;
    const main = document.getElementById('mainDisplay');
    const previous = document.getElementById('previousDisplay');
    const mirror = document.getElementById('ssExpression');
    const result = document.getElementById('ssResult');
    const history = document.getElementById('historyDisplay');
    const historyMirror = document.getElementById('ssHistory');
    historyMirror.hidden = history.hidden;
    document.getElementById('ssHistoryExpression').innerHTML = document.getElementById('historyExpression').innerHTML;
    document.getElementById('ssHistoryResult').innerHTML = document.getElementById('historyResult').innerHTML;
    this.panel.classList.toggle('multiview', document.getElementById('screen').classList.contains('multiview'));
    document.getElementById('ssIndicators').innerHTML =
      document.getElementById('indicatorsDisplay').innerHTML;
    mirror.innerHTML = previous.innerHTML;
    mirror.style.whiteSpace = previous.style.whiteSpace;
    mirror.style.fontFamily = previous.style.fontFamily;
    mirror.style.textAlign = previous.style.textAlign;
    result.innerHTML = main.innerHTML;
    result.style.fontSize = main.style.fontSize;
    result.className = 'ss-result' + (main.classList.contains('error') ? ' error' : '');
  }

  _initDrag() {
    const header = this.panel.querySelector('.second-screen-header');
    const drag = { active: false, startX: 0, startY: 0, origLeft: 0, origTop: 0 };

    const start = (cx, cy) => {
      drag.active   = true;
      drag.startX   = cx;
      drag.startY   = cy;
      drag.origLeft = this.panel.offsetLeft;
      drag.origTop  = this.panel.offsetTop;
    };
    const move = (cx, cy) => {
      if (!drag.active) return;
      this.panel.style.left = (drag.origLeft + cx - drag.startX) + 'px';
      this.panel.style.top  = (drag.origTop  + cy - drag.startY) + 'px';
    };
    const end = () => { drag.active = false; };

    header.addEventListener('mousedown',  e => start(e.clientX, e.clientY));
    document.addEventListener('mousemove', e => move(e.clientX, e.clientY));
    document.addEventListener('mouseup',   end);

    header.addEventListener('touchstart', e => start(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    document.addEventListener('touchmove', e => {
      if (drag.active) { e.preventDefault(); move(e.touches[0].clientX, e.touches[0].clientY); }
    }, { passive: false });
    document.addEventListener('touchend', end);
  }

  _initToggle() {
    document.getElementById('secondScreenToggle')
      .addEventListener('click', () => this.toggle());
    document.getElementById('secondScreenClose')
      .addEventListener('click', () => this.hide());
    document.addEventListener('keydown', e => {
      if (e.altKey && e.key === 's') { e.preventDefault(); this.toggle(); }
    });
  }
}

// ============================================================
// SECTION 6: colorChanger
// ============================================================

function colorChanger(color) {
  if (color === 'blue') {
    document.body.removeAttribute('data-colorway');
  } else {
    document.body.dataset.colorway = color;
  }
}

// ============================================================
// SECTION 7: Bootstrap
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
  const calc = new Calculator();
  const dm   = new DisplayManager();
  const ss   = new SecondScreen();

  calc.displayManager = dm;
  calc.secondScreen   = ss;
  calc.dataTools      = new DataTools({
    createEditor: () => Object.assign(new Calculator(), {
      memory: { ...calc.memory }, ans: calc.ans, angleMode: calc.angleMode, printMode: calc.printMode,
    }),
    evaluate: (tokens, x, variables) => Evaluator.evaluate(tokens, calc.angleMode, calc.ans, {
      ...calc.memory, ...(x === undefined ? {} : { x }), ...variables,
    }, calc.printMode),
    formatTokens: tokens => dm._tokensToString(tokens),
    insertValue: value => calc._insertValue(value),
  });
  dm.update(calc);

  const handleButton = e => {
    const btn = e.target.closest('button');
    if (!btn || (e.currentTarget.classList.contains('calculator-tools') && !btn.dataset.action)) return;
    calc.handleKey(btn.dataset.action, btn.textContent.trim());
  };
  document.querySelector('.calculator-keys').addEventListener('click', handleButton);
  document.querySelector('.calculator-tools')?.addEventListener('click', handleButton);

  // Keyboard support
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    if (/^\d$/.test(e.key)) { e.preventDefault(); calc.handleKey(undefined, e.key); return; }
    const map = {
      '+': 'addition', '-': 'subtraction', '*': 'multiplication', '/': 'division',
      '^': 'power', '(': 'open-paren', ')': 'close-paren', '.': 'decimal',
      'Enter': 'calculate', 'Backspace': 'delete', 'Escape': 'clear',
      'ArrowUp': 'up', 'ArrowDown': 'down', 'ArrowLeft': 'left', 'ArrowRight': 'right',
      'Delete': 'delete', 'Insert': 'ins', 'x': 'variables',
    };
    const action = map[e.key];
    if (action) { e.preventDefault(); calc.handleKey(action, e.key); }
  });

  window.colorChanger = colorChanger;
});
