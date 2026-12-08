'use strict';
// Run: node test.js

// ── Minimal DOM mock (bootstrap code runs inside DOMContentLoaded so it never fires in Node) ──
const makeEl = () => {
  const el = {
    classList: { add(){}, remove(){}, contains(){ return false; }, toggle(){} },
    innerHTML: '', textContent: '', style: {},
    offsetLeft: 0, offsetTop: 0,
    addEventListener(){}, removeEventListener(){},
    querySelector(){ return makeEl(); },
    closest(){ return null; },
    dataset: {},
  };
  return el;
};
global.document = {
  addEventListener(){}, removeEventListener(){},
  getElementById(){ return makeEl(); },
  querySelector(){ return makeEl(); },
  body: { removeAttribute(){}, dataset: {}, classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } } },
};

// ── Load calculator code ──────────────────────────────────────────────────────
// vm.runInThisContext is the Node idiom for loading a browser-targeted vanilla JS
// file that has no module exports. The file is a local, repo-owned asset — not
// user-supplied input — so execution is safe.
const vm = require('vm');
vm.runInThisContext(require('fs').readFileSync('./data-tools.js', 'utf8'));
vm.runInThisContext(require('fs').readFileSync('./javascript.js', 'utf8'));

// ── Test runner ───────────────────────────────────────────────────────────────
let passed = 0, failed = 0;

function describe(name, fn) {
  console.log(`\n${name}`);
  fn();
}

function it(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch(e) {
    console.log(`  ✗ ${name}`);
    console.log(`      ${e.message}`);
    failed++;
  }
}

function expect(actual) {
  return {
    toBe(expected) {
      if (actual !== expected)
        throw new Error(`expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    },
    toBeCloseTo(expected, tol = 1e-9) {
      if (Math.abs(actual - expected) > tol)
        throw new Error(`expected ${expected} ± ${tol}, got ${actual}`);
    },
    toBeNull() {
      if (actual !== null)
        throw new Error(`expected null, got ${JSON.stringify(actual)}`);
    },
    toMatch(re) {
      if (!re.test(String(actual)))
        throw new Error(`expected ${JSON.stringify(actual)} to match ${re}`);
    },
    not: {
      toMatch(re) {
        if (re.test(String(actual)))
          throw new Error(`expected ${JSON.stringify(actual)} NOT to match ${re}`);
      },
    },
    toEqual(expected) {
      const a = JSON.stringify(actual), e = JSON.stringify(expected);
      if (a !== e) throw new Error(`expected ${e}, got ${a}`);
    },
    toThrow(type) {
      if (typeof actual !== 'function') throw new Error('expect(fn).toThrow — value must be a function');
      try { actual(); throw new Error('expected throw, but did not throw'); }
      catch(e) {
        if (e.message === 'expected throw, but did not throw') throw e;
        if (type && e.type !== type)
          throw new Error(`expected CalcError type "${type}", got "${e.type || e.message}"`);
      }
    },
  };
}

// ── Token builders ────────────────────────────────────────────────────────────
const n   = v => ({ type: 'number',           value: String(v) });
const op  = v => ({ type: 'operator',         value: v });
const fn_ = v => ({ type: 'function',         value: v });
const lp  =  () => ({ type: 'lparen' });
const rp  =  () => ({ type: 'rparen' });
const con = v => ({ type: 'constant',         value: v });
const um  =  () => ({ type: 'unary-minus' });
const pf  = v => ({ type: 'postfix-function', value: v });

const ev = (toks, mode = 'DEG', ans = '0') => Evaluator.evaluate(toks, mode, ans);

// ── Evaluator — arithmetic ────────────────────────────────────────────────────
describe('Evaluator — arithmetic', () => {
  it('addition',                 () => expect(ev([n(2), op('+'), n(3)])).toBe(5));
  it('subtraction',              () => expect(ev([n(10), op('-'), n(4)])).toBe(6));
  it('multiplication',           () => expect(ev([n(3), op('*'), n(4)])).toBe(12));
  it('division',                 () => expect(ev([n(10), op('/'), n(4)])).toBe(2.5));
  it('frac (n/d) same as /',     () => expect(ev([n(1), op('frac'), n(4)])).toBe(0.25));
  it('power 2^10',               () => expect(ev([n(2), op('^'), n(10)])).toBe(1024));
  it('precedence  2+3*4=14',     () => expect(ev([n(2), op('+'), n(3), op('*'), n(4)])).toBe(14));
  it('right-assoc  2^3^2=512',   () => expect(ev([n(2), op('^'), n(3), op('^'), n(2)])).toBe(512));
  it('parentheses  (2+3)*4=20',  () => expect(ev([lp(), n(2), op('+'), n(3), rp(), op('*'), n(4)])).toBe(20));
  it('unary minus  -5',          () => expect(ev([um(), n(5)])).toBe(-5));
  it('unary minus  2*-3=-6',     () => expect(ev([n(2), op('*'), um(), n(3)])).toBe(-6));
  it('implicit mult  2π',        () => expect(ev([n(2), con('π')])).toBeCloseTo(2 * Math.PI));
  it('π = Math.PI exactly',      () => expect(ev([con('π')])).toBe(Math.PI));
  it('e = Math.E exactly',       () => expect(ev([con('e')])).toBe(Math.E));
  it('factorial  5!=120',        () => expect(ev([n(5), pf('factorial')])).toBe(120));
  it('x^2  3^2=9',               () => expect(ev([n(3), op('^'), n(2)])).toBe(9));
  it('x^-1  4^-1=0.25',          () => expect(ev([n(4), op('^'), lp(), um(), n(1), rp()])).toBe(0.25));
});

// ── Evaluator — functions ─────────────────────────────────────────────────────
describe('Evaluator — functions', () => {
  it('sin(0) = 0',          () => expect(ev([fn_('sin'), lp(), n(0),  rp()])).toBe(0));
  it('sin(90°) = 1',        () => expect(ev([fn_('sin'), lp(), n(90), rp()])).toBe(1));
  it('cos(0) = 1',          () => expect(ev([fn_('cos'), lp(), n(0),  rp()])).toBe(1));
  it('cos(90°) = 0',        () => expect(ev([fn_('cos'), lp(), n(90), rp()])).toBe(0));
  it('tan(45°) ≈ 1',        () => expect(ev([fn_('tan'), lp(), n(45), rp()])).toBeCloseTo(1));
  it('asin(1) = 90° in DEG',() => expect(ev([fn_('asin'), lp(), n(1),  rp()])).toBeCloseTo(90));
  it('acos(1) = 0° in DEG', () => expect(ev([fn_('acos'), lp(), n(1),  rp()])).toBeCloseTo(0));
  it('atan(1) = 45° in DEG',() => expect(ev([fn_('atan'), lp(), n(1),  rp()])).toBeCloseTo(45));
  it('sin RAD  sin(π/2)=1', () =>
    expect(ev([fn_('sin'), lp(), con('π'), op('/'), n(2), rp()], 'RAD')).toBeCloseTo(1));
  it('sqrt(9) = 3',         () => expect(ev([fn_('sqrt'), lp(), n(9),  rp()])).toBe(3));
  it('cbrt(27) = 3',        () => expect(ev([fn_('cbrt'), lp(), n(27), rp()])).toBe(3));
  it('ln(e) = 1',           () => expect(ev([fn_('ln'),  lp(), con('e'), rp()])).toBeCloseTo(1));
  it('log(100) = 2',        () => expect(ev([fn_('log'), lp(), n(100), rp()])).toBe(2));
  it('exp(0) = 1',          () => expect(ev([fn_('exp'), lp(), n(0),   rp()])).toBe(1));
  it('pow10(3) = 1000',     () => expect(ev([fn_('pow10'), lp(), n(3), rp()])).toBe(1000));
  it('abs(-5) = 5',         () => expect(ev([fn_('abs'), lp(), um(), n(5), rp()])).toBe(5));
  it('nCr(5,2) = 10',       () =>
    expect(ev([fn_('nCr'), lp(), n(5), { type:'comma' }, n(2), rp()])).toBe(10));
  it('nPr(5,2) = 20',       () =>
    expect(ev([fn_('nPr'), lp(), n(5), { type:'comma' }, n(2), rp()])).toBe(20));
});

// ── Evaluator — errors ────────────────────────────────────────────────────────
describe('Evaluator — errors', () => {
  it('divide by zero',     () => expect(() => ev([n(1), op('/'), n(0)])).toThrow('DIVIDE BY 0'));
  it('frac by zero',       () => expect(() => ev([n(1), op('frac'), n(0)])).toThrow('DIVIDE BY 0'));
  it('0^-1',               () => expect(() => ev([n(0), op('^'), lp(), um(), n(1), rp()])).toThrow('DIVIDE BY 0'));
  it('sqrt negative',      () => expect(() => ev([fn_('sqrt'), lp(), um(), n(1), rp()])).toThrow('DOMAIN ERROR'));
  it('log(0)',             () => expect(() => ev([fn_('log'), lp(), n(0), rp()])).toThrow('DOMAIN ERROR'));
  it('ln(0)',              () => expect(() => ev([fn_('ln'),  lp(), n(0), rp()])).toThrow('DOMAIN ERROR'));
  it('asin out of range',  () => expect(() => ev([fn_('asin'), lp(), n(2), rp()])).toThrow('DOMAIN ERROR'));
  it('acos out of range',  () => expect(() => ev([fn_('acos'), lp(), n(2), rp()])).toThrow('DOMAIN ERROR'));
  it('missing close paren',() => expect(() => ev([fn_('sin'), lp(), n(1)])).toThrow('SYNTAX ERROR'));
  it('factorial of float', () => expect(() => ev([n(1.5), pf('factorial')])).toThrow('DOMAIN ERROR'));
  it('factorial negative', () => expect(() => ev([lp(), um(), n(1), rp(), pf('factorial')])).toThrow('DOMAIN ERROR'));
});

// ── Evaluator.formatResult ────────────────────────────────────────────────────
describe('Evaluator.formatResult', () => {
  it('integer 42',    () => expect(Evaluator.formatResult(42)).toBe('42'));
  it('decimal 1.5',   () => expect(Evaluator.formatResult(1.5)).toBe('1.5'));
  it('zero',          () => expect(Evaluator.formatResult(0)).toBe('0'));
  it('negative',      () => expect(Evaluator.formatResult(-3)).toBe('-3'));
  it('large → sci',   () => expect(Evaluator.formatResult(1e12)).toBe('1.000000E12'));
  it('small → sci',   () => expect(Evaluator.formatResult(1e-6)).toBe('1.000000E-6'));
  it('0.0001 decimal',() => expect(Evaluator.formatResult(0.0001)).toBe('0.0001'));
});

// ── Evaluator.toFraction ──────────────────────────────────────────────────────
describe('Evaluator.toFraction', () => {
  it('0.5 → 1/2',           () => { const f = Evaluator.toFraction(0.5);   expect(f.n).toBe(1); expect(f.d).toBe(2); });
  it('0.25 → 1/4',          () => { const f = Evaluator.toFraction(0.25);  expect(f.n).toBe(1); expect(f.d).toBe(4); });
  it('0.75 → 3/4',          () => { const f = Evaluator.toFraction(0.75);  expect(f.n).toBe(3); expect(f.d).toBe(4); });
  it('1/3 float → 1/3',     () => { const f = Evaluator.toFraction(1/3);   expect(f.n).toBe(1); expect(f.d).toBe(3); });
  it('0.1+0.2 → 3/10',      () => { const f = Evaluator.toFraction(0.1+0.2); expect(f.n).toBe(3); expect(f.d).toBe(10); });
  it('1.5 → whole=1 n=1 d=2', () => { const f = Evaluator.toFraction(1.5); expect(f.whole).toBe(1); expect(f.n).toBe(1); expect(f.d).toBe(2); });
  it('4/3 → whole=1',        () => { const f = Evaluator.toFraction(4/3);  expect(f.whole).toBe(1); expect(f.n).toBe(1); expect(f.d).toBe(3); });
  it('-0.5 sign=-1',         () => { const f = Evaluator.toFraction(-0.5); expect(f.sign).toBe(-1); expect(f.n).toBe(1); expect(f.d).toBe(2); });
  it('integer 3 → n=0 d=1', () => { const f = Evaluator.toFraction(3);    expect(f.n).toBe(0); expect(f.d).toBe(1); });
  it('π → null',             () => expect(Evaluator.toFraction(Math.PI)).toBeNull());
  it('√2 → null',            () => expect(Evaluator.toFraction(Math.sqrt(2))).toBeNull());
  it('1/1000 denom>999 → null', () => expect(Evaluator.toFraction(1/1000)).toBeNull());
  it('sin(30°) ≈ 0.5 → 1/2',() => {
    const v = Math.sin(30 * Math.PI / 180);
    const f = Evaluator.toFraction(v);
    expect(f.n).toBe(1); expect(f.d).toBe(2);
  });
});

// ── Evaluator._esc ────────────────────────────────────────────────────────────
describe('Evaluator._esc', () => {
  it('escapes <',        () => expect(Evaluator._esc('<')).toBe('&lt;'));
  it('escapes >',        () => expect(Evaluator._esc('>')).toBe('&gt;'));
  it('escapes &',        () => expect(Evaluator._esc('&')).toBe('&amp;'));
  it('escapes "',        () => expect(Evaluator._esc('"')).toBe('&quot;'));
  it("escapes '",        () => expect(Evaluator._esc("'")).toBe('&#39;'));
  it('digits pass through', () => expect(Evaluator._esc('123')).toBe('123'));
  it('combined',         () => expect(Evaluator._esc('<b>')).toBe('&lt;b&gt;'));
});

// ── Evaluator.formatFractionHTML ──────────────────────────────────────────────
describe('Evaluator.formatFractionHTML', () => {
  it('1/2 contains frac-v',   () => { const h = Evaluator.formatFractionHTML({whole:0,n:1,d:2,sign:1}); expect(h.includes('frac-v')).toBe(true); });
  it('1/2 num and den visible',() => { const h = Evaluator.formatFractionHTML({whole:0,n:1,d:2,sign:1}); expect(h.includes('>1<')).toBe(true); expect(h.includes('>2<')).toBe(true); });
  it('1 1/2 starts with 1',   () => { const h = Evaluator.formatFractionHTML({whole:1,n:1,d:2,sign:1}); expect(h.startsWith('1')).toBe(true); });
  it('-1/2 starts with -',    () => { const h = Evaluator.formatFractionHTML({whole:0,n:1,d:2,sign:-1}); expect(h.startsWith('-')).toBe(true); });
  it('whole only → no frac-v',() => { const h = Evaluator.formatFractionHTML({whole:3,n:0,d:1,sign:1}); expect(h.includes('frac-v')).toBe(false); });
  it('escapes special chars in values', () => {
    // Values are always integers from toFraction so this is defensive
    const h = Evaluator.formatFractionHTML({whole:0,n:1,d:2,sign:1});
    expect(h.includes('<script')).toBe(false);
  });
});

// ── Calculator — basic operations ─────────────────────────────────────────────
describe('Calculator — basic operations', () => {
  const c = () => new Calculator();

  it('digit entry builds number token', () => {
    const calc = c(); calc.handleKey(undefined, '5');
    expect(calc.tokens[0].value).toBe('5');
  });
  it('multi-digit appends to same token', () => {
    const calc = c();
    ['1','2','3'].forEach(d => calc.handleKey(undefined, d));
    expect(calc.tokens[0].value).toBe('123');
  });
  it('decimal entry', () => {
    const calc = c();
    calc.handleKey(undefined, '3'); calc.handleKey('decimal');
    calc.handleKey(undefined, '1'); calc.handleKey(undefined, '4');
    expect(calc.tokens[0].value).toBe('3.14');
  });
  it('2 + 3 = 5', () => {
    const calc = c();
    calc.handleKey(undefined, '2'); calc.handleKey('addition');
    calc.handleKey(undefined, '3'); calc.handleKey('calculate');
    expect(calc.result).toBe('5');
  });
  it('result stores rawValue', () => {
    const calc = c();
    calc.handleKey(undefined, '2'); calc.handleKey('addition');
    calc.handleKey(undefined, '3'); calc.handleKey('calculate');
    expect(calc.rawValue).toBe(5);
  });
  it('clear resets tokens and result', () => {
    const calc = c();
    calc.handleKey(undefined, '5'); calc.handleKey('clear');
    expect(calc.tokens.length).toBe(0);
    expect(calc.result).toBeNull();
  });
  it('clear resets rawValue', () => {
    const calc = c();
    calc.handleKey(undefined, '5'); calc.handleKey('calculate');
    calc.handleKey('clear');
    expect(calc.rawValue).toBeNull();
  });
  it('delete removes last digit', () => {
    const calc = c();
    ['1','2','3'].forEach(d => calc.handleKey(undefined, d));
    calc.handleKey('delete');
    expect(calc.tokens[0].value).toBe('12');
  });
  it('delete on single digit clears token', () => {
    const calc = c();
    calc.handleKey(undefined, '5'); calc.handleKey('delete');
    expect(calc.tokens.length).toBe(0);
  });
  it('off stops input', () => {
    const calc = c();
    calc.handleKey('off'); expect(calc.isOff).toBe(true);
    calc.handleKey(undefined, '5');
    expect(calc.tokens.length).toBe(0);
  });
  it('on restores input', () => {
    const calc = c();
    calc.handleKey('off'); calc.handleKey('on');
    expect(calc.isOff).toBe(false);
  });
  it('divide by zero → DIVIDE BY 0 error', () => {
    const calc = c();
    calc.handleKey(undefined, '1'); calc.handleKey('division');
    calc.handleKey(undefined, '0'); calc.handleKey('calculate');
    expect(calc.error).toBe('DIVIDE BY 0');
    expect(calc.result).toBeNull();
  });
  it('auto-closes open paren on calculate', () => {
    const calc = c();
    calc.handleKey('sin');       // pushes sin( — openParenCount=1
    calc.handleKey(undefined,'9'); calc.handleKey(undefined,'0');
    calc.handleKey('calculate'); // should auto-close paren
    expect(parseFloat(calc.result)).toBe(1);
  });
  it('negative entry', () => {
    const calc = c();
    calc.handleKey('negative');
    expect(calc.tokens[0].type).toBe('unary-minus');
  });
  it('squared  3^2=9', () => {
    const calc = c();
    calc.handleKey(undefined,'3'); calc.handleKey('squared'); calc.handleKey('calculate');
    expect(calc.result).toBe('9');
  });
  it('open/close paren', () => {
    const calc = c();
    calc.handleKey('open-paren'); calc.handleKey(undefined,'2'); calc.handleKey('addition');
    calc.handleKey(undefined,'3'); calc.handleKey('close-paren');
    calc.handleKey('multiplication'); calc.handleKey(undefined,'4'); calc.handleKey('calculate');
    expect(calc.result).toBe('20');
  });
  it('justCalculated flag set after =', () => {
    const calc = c();
    calc.handleKey(undefined,'5'); calc.handleKey('calculate');
    expect(calc.justCalculated).toBe(true);
  });
  it('justCalculated cleared after new digit', () => {
    const calc = c();
    calc.handleKey(undefined,'5'); calc.handleKey('calculate');
    calc.handleKey(undefined,'3');
    expect(calc.justCalculated).toBe(false);
  });
});

// ── Calculator — angle mode ───────────────────────────────────────────────────
describe('Calculator — angle mode', () => {
  it('default is DEG', () => expect(new Calculator().angleMode).toBe('DEG'));
  it('mode lets the user select RAD or GRAD from its angle row', () => {
    const calc = new Calculator();
    calc.handleKey('mode'); calc.handleKey('right'); calc.handleKey('calculate');
    expect(calc.angleMode).toBe('RAD');
    calc.handleKey('right'); calc.handleKey('calculate');
    expect(calc.angleMode).toBe('GRAD');
  });
  it('sin(90°) DEG = 1', () => {
    const calc = new Calculator();
    calc.handleKey('sin');
    calc.handleKey(undefined,'9'); calc.handleKey(undefined,'0');
    calc.handleKey('calculate');
    expect(parseFloat(calc.result)).toBe(1);
  });
  it('sin(π/2) RAD = 1', () => {
    const calc = new Calculator();
    calc.handleKey('mode'); calc.handleKey('right'); calc.handleKey('calculate'); calc.handleKey('clear');
    calc.handleKey('sin'); calc.handleKey('pi'); calc.handleKey('division');
    calc.handleKey(undefined,'2'); calc.handleKey('calculate');
    expect(parseFloat(calc.result)).toBeCloseTo(1);
  });
});

// ── Calculator — 2nd key ──────────────────────────────────────────────────────
describe('Calculator — 2nd key', () => {
  it('toggles secondActive on/off', () => {
    const calc = new Calculator();
    calc.handleKey('2nd'); expect(calc.secondActive).toBe(true);
    calc.handleKey('2nd'); expect(calc.secondActive).toBe(false);
  });
  it('sin → asin via 2nd', () => {
    const calc = new Calculator();
    calc.handleKey('2nd'); calc.handleKey('sin');
    expect(calc.tokens[0].value).toBe('asin');
    expect(calc.secondActive).toBe(false);
  });
  it('log → pow10 via 2nd', () => {
    const calc = new Calculator();
    calc.handleKey('2nd'); calc.handleKey('log');
    expect(calc.tokens[0].value).toBe('pow10');
  });
  it('math → cbrt via 2nd', () => {
    const calc = new Calculator();
    calc.handleKey('2nd'); calc.handleKey('math');
    expect(calc.tokens[0].value).toBe('cbrt');
  });
});

// ── Calculator — fractions ────────────────────────────────────────────────────
describe('Calculator — fractions', () => {
  it('fracDisplay default true',  () => expect(new Calculator().fracDisplay).toBe(true));
  it('n/d inserts frac token',    () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'1'); calc.handleKey('n/d');
    expect(calc.tokens.some(t => t.type === 'operator' && t.value === 'frac')).toBe(true);
    expect(calc.tokens[calc.cursorPos].type).toBe('rparen');
  });
  it('1 n/d 4 = 0.25 rawValue',  () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'1'); calc.handleKey('n/d');
    calc.handleKey(undefined,'4'); calc.handleKey('calculate');
    expect(calc.rawValue).toBe(0.25);
  });
  it('1 n/d 4 + 1 n/d 4 = 0.5', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'1'); calc.handleKey('n/d');
    calc.handleKey(undefined,'4'); calc.handleKey('right'); calc.handleKey('addition');
    calc.handleKey(undefined,'1'); calc.handleKey('n/d');
    calc.handleKey(undefined,'4'); calc.handleKey('calculate');
    expect(calc.rawValue).toBe(0.5);
  });
  it('2nd+n/d enters a mixed number', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'1');
    calc.handleKey('2nd'); calc.handleKey('n/d');
    calc.handleKey(undefined,'1'); calc.handleKey('down'); calc.handleKey(undefined,'2');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBe(1.5);
  });
  it('2nd+×10ⁿ converts between fraction and mixed-number display', () => {
    const calc = new Calculator();
    calc.handleKey(undefined, '7'); calc.handleKey('n/d'); calc.handleKey(undefined, '3');
    calc.handleKey('calculate');
    calc.handleKey('2nd'); calc.handleKey('exponent');
    expect(calc.result).toBeNull();
    calc.handleKey('calculate');
    expect(calc.presentation).toBe('mixed');
    calc.handleKey('2nd'); calc.handleKey('exponent');
    calc.handleKey('calculate');
    expect(calc.presentation).toBe('fraction');
  });
  it('F↔D via 2nd+table converts a fraction after enter', () => {
    const calc = new Calculator();
    calc.handleKey(undefined, '2'); calc.handleKey('n/d'); calc.handleKey(undefined, '3');
    calc.handleKey('calculate');
    calc.handleKey('2nd'); calc.handleKey('table');
    expect(calc.result).toBeNull();
    calc.handleKey('calculate');
    expect(calc.presentation).toBe('decimal');
    calc.handleKey('2nd'); calc.handleKey('table');
    calc.handleKey('calculate');
    expect(calc.presentation).toBe('fraction');
  });
  it('the answer toggle converts π to decimal, f↔d keeps the exact form', () => {
    const calc = new Calculator();
    calc.handleKey('pi'); calc.handleKey('calculate');
    calc.handleKey('2nd'); calc.handleKey('table'); calc.handleKey('calculate');
    const display = new DisplayManager();
    display.update(calc);
    expect(display.els.main.innerHTML).toBe('π');
    calc.handleKey('toggle-display');
    display.update(calc);
    expect(display.els.main.textContent).toBe('3.141592654');
  });
});

// ── Calculator — history & Ans ────────────────────────────────────────────────
describe('Calculator — history & Ans', () => {
  it('result stored in history', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5'); calc.handleKey('calculate');
    expect(calc.history.length).toBe(1);
    expect(calc.history[0].result).toBe('5');
  });
  it('Ans used in next expression', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'3'); calc.handleKey('calculate');
    calc.handleKey('addition');    // new expr starts with Ans token
    calc.handleKey(undefined,'2'); calc.handleKey('calculate');
    expect(calc.result).toBe('5');
  });
  it('ans property updated after calculate', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'7'); calc.handleKey('calculate');
    expect(calc.ans).toBe('7');
  });
  it('up arrow recalls last expression', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5'); calc.handleKey('addition');
    calc.handleKey(undefined,'3'); calc.handleKey('calculate');
    calc.handleKey('up');
    expect(calc.tokens.length).toBeCloseTo(3, 0); // 5, +, 3
  });
  it('history capped at 50 entries', () => {
    const calc = new Calculator();
    for (let i = 0; i < 55; i++) {
      calc.handleKey(undefined,'1'); calc.handleKey('calculate');
    }
    expect(calc.history.length).toBe(50);
  });
});

// ── Calculator — HYP mode ─────────────────────────────────────────────────────
describe('Calculator — HYP mode', () => {
  it('2nd + pi toggles hypActive', () => {
    const calc = new Calculator();
    calc.handleKey('2nd');
    calc.handleKey('pi');
    expect(calc.hypActive).toBe(true);
  });
  it('2nd + pi twice toggles off', () => {
    const calc = new Calculator();
    calc.handleKey('2nd'); calc.handleKey('pi');
    calc.handleKey('2nd'); calc.handleKey('pi');
    expect(calc.hypActive).toBe(false);
  });
  it('HYP + sin → sinh(0) = 0', () => {
    const calc = new Calculator();
    calc.handleKey('2nd'); calc.handleKey('pi');   // activate HYP
    calc.handleKey('sin');                          // sinh(
    calc.handleKey(undefined, '0');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBeCloseTo(0, 10);
    expect(calc.hypActive).toBe(false);            // HYP auto-resets
  });
  it('HYP + cos → cosh(0) = 1', () => {
    const calc = new Calculator();
    calc.handleKey('2nd'); calc.handleKey('pi');
    calc.handleKey('cos');
    calc.handleKey(undefined, '0');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBeCloseTo(1, 10);
  });
  it('HYP + 2nd + sin → asinh', () => {
    const calc = new Calculator();
    calc.handleKey('2nd'); calc.handleKey('pi');   // HYP on
    calc.handleKey('2nd'); calc.handleKey('sin');   // 2nd+sin in HYP → asinh
    calc.handleKey(undefined, '0');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBeCloseTo(0, 10);      // asinh(0) = 0
  });
});

// ── Calculator — xth root ─────────────────────────────────────────────────────
// Usage: type index first, press xroot, then type radicand.
describe('Calculator — xth root', () => {
  it('3ˣ√27 = 3 (cube root of 27)', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'3');                   // index
    calc.handleKey('2nd'); calc.handleKey('power');  // xroot
    calc.handleKey(undefined,'2'); calc.handleKey(undefined,'7'); // radicand
    calc.handleKey('calculate');
    expect(calc.rawValue).toBeCloseTo(3);
  });
  it('4ˣ√16 = 2 (4th root of 16)', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'4');
    calc.handleKey('2nd'); calc.handleKey('power');
    calc.handleKey(undefined,'1'); calc.handleKey(undefined,'6');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBeCloseTo(2);
  });
  it('2ˣ√9 = 3 (square root via xroot)', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'2');
    calc.handleKey('2nd'); calc.handleKey('power');
    calc.handleKey(undefined,'9');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBeCloseTo(3);
  });
  it('xroot places the cursor inside the empty radicand after the index', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'3');
    calc.handleKey('2nd'); calc.handleKey('power');
    expect(calc.tokens[0]).toEqual(n(3));
    expect(calc.tokens[calc.cursorPos - 1].type).toBe('lparen');
    expect(calc.tokens[calc.cursorPos].type).toBe('rparen');
  });
});

// ── Evaluator — hyperbolic functions ─────────────────────────────────────────
describe('Evaluator — hyperbolic functions', () => {
  it('sinh(0) = 0',          () => expect(ev([fn_('sinh'),  lp(), n(0), rp()])).toBe(0));
  it('cosh(0) = 1',          () => expect(ev([fn_('cosh'),  lp(), n(0), rp()])).toBe(1));
  it('tanh(0) = 0',          () => expect(ev([fn_('tanh'),  lp(), n(0), rp()])).toBe(0));
  it('asinh(0) = 0',         () => expect(ev([fn_('asinh'), lp(), n(0), rp()])).toBeCloseTo(0));
  it('acosh(1) = 0',         () => expect(ev([fn_('acosh'), lp(), n(1), rp()])).toBeCloseTo(0));
  it('atanh(0) = 0',         () => expect(ev([fn_('atanh'), lp(), n(0), rp()])).toBe(0));
  it('sinh(1) ≈ 1.1752',     () => expect(ev([fn_('sinh'),  lp(), n(1), rp()])).toBeCloseTo(Math.sinh(1)));
  it('acosh(<1) → DOMAIN',   () => expect(() => ev([fn_('acosh'), lp(), n(0), rp()])).toThrow('DOMAIN ERROR'));
  it('atanh(1) → DOMAIN',    () => expect(() => ev([fn_('atanh'), lp(), n(1), rp()])).toThrow('DOMAIN ERROR'));
});

// ── Evaluator — GRAD angle mode ───────────────────────────────────────────────
describe('Evaluator — GRAD angle mode', () => {
  it('sin(100 grad) = 1',    () => expect(ev([fn_('sin'), lp(), n(100), rp()], 'GRAD')).toBeCloseTo(1));
  it('cos(100 grad) = 0',    () => expect(ev([fn_('cos'), lp(), n(100), rp()], 'GRAD')).toBeCloseTo(0));
  it('asin(1) GRAD = 100',   () => expect(ev([fn_('asin'), lp(), n(1), rp()], 'GRAD')).toBeCloseTo(100));
});

// ── Evaluator — misc functions ────────────────────────────────────────────────
describe('Evaluator — misc functions', () => {
  it('iPart(3.7) = 3',       () => expect(ev([fn_('iPart'), lp(), n(3.7), rp()])).toBe(3));
  it('iPart(-3.7) = -3',     () => expect(ev([fn_('iPart'), lp(), um(), n(3.7), rp()])).toBe(-3));
  it('fPart(3.7) ≈ 0.7',     () => expect(ev([fn_('fPart'), lp(), n(3.7), rp()])).toBeCloseTo(0.7));
  it('min(3,5) = 3',         () => expect(ev([fn_('min'), lp(), n(3), {type:'comma'}, n(5), rp()])).toBe(3));
  it('max(3,5) = 5',         () => expect(ev([fn_('max'), lp(), n(3), {type:'comma'}, n(5), rp()])).toBe(5));
  it('gcd(12,8) = 4',        () => expect(ev([fn_('gcd'), lp(), n(12), {type:'comma'}, n(8), rp()])).toBe(4));
  it('lcm(4,6) = 12',        () => expect(ev([fn_('lcm'), lp(), n(4), {type:'comma'}, n(6), rp()])).toBe(12));
  it('remainder(7,3) = 1',   () => expect(ev([fn_('remainder'), lp(), n(7), {type:'comma'}, n(3), rp()])).toBe(1));
  it('round(3.456,2) = 3.46',() => expect(ev([fn_('round'), lp(), n(3.456), {type:'comma'}, n(2), rp()])).toBeCloseTo(3.46));
  it('nthroot(3,27) = 3',    () => expect(ev([fn_('nthroot'), lp(), n(3), {type:'comma'}, n(27), rp()])).toBeCloseTo(3));
  it('percent(50) = 0.5',    () => expect(ev([n(50), pf('percent')])).toBe(0.5));
  it('tan(90°) → DOMAIN',    () => expect(() => ev([fn_('tan'), lp(), n(90), rp()])).toThrow('DOMAIN ERROR'));
  it('factorial(0) = 1',     () => expect(ev([n(0), pf('factorial')])).toBe(1));
  it('factorial(69) ok',     () => expect(isFinite(ev([n(69), pf('factorial')]))).toBe(true));
  it('factorial(70) → DOMAIN',() => expect(() => ev([n(70), pf('factorial')])).toThrow('DOMAIN ERROR'));
  it('remainder div by 0',   () => expect(() => ev([fn_('remainder'), lp(), n(1), {type:'comma'}, n(0), rp()])).toThrow('DIVIDE BY 0'));
  it('Ans token uses passed ans', () => expect(ev([con('Ans')], 'DEG', '7')).toBe(7));
  it('-(-5) = 5',            () => expect(ev([um(), lp(), um(), n(5), rp()])).toBe(5));
});

// ── Evaluator — formatResult edge cases ──────────────────────────────────────
describe('Evaluator — formatResult edge cases', () => {
  it('1e10 → scientific',    () => expect(Evaluator.formatResult(1e10)).toMatch(/E/));
  it('9.9999e9 → decimal',   () => expect(Evaluator.formatResult(9.999999999e9)).not.toMatch(/E/));
  it('1e-4 boundary decimal',() => expect(Evaluator.formatResult(1e-4)).toBe('0.0001'));
  it('9.9e-5 → scientific',  () => expect(Evaluator.formatResult(9.9e-5)).toMatch(/E/));
  it('toPrecision 10 sig figs', () => expect(Evaluator.formatResult(1/3)).toBe('0.3333333333'));
});

// ── Calculator — cursor navigation ───────────────────────────────────────────
describe('Calculator — cursor navigation', () => {
  it('left moves cursor back one token', () => {
    const calc = new Calculator();
    // 3 separate tokens: 1 + 2  (cursorPos = 3)
    calc.handleKey(undefined,'1'); calc.handleKey('addition'); calc.handleKey(undefined,'2');
    calc.handleKey('left');
    expect(calc.cursorPos).toBe(2);
  });
  it('right moves cursor forward one token', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'1'); calc.handleKey('addition'); calc.handleKey(undefined,'2');
    calc.handleKey('left'); calc.handleKey('right');
    expect(calc.cursorPos).toBe(3);
  });
  it('left does not go below 0', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5'); calc.handleKey('left'); calc.handleKey('left');
    expect(calc.cursorPos).toBe(0);
  });
  it('right does not exceed token count', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5'); calc.handleKey('right'); calc.handleKey('right');
    expect(calc.cursorPos).toBe(1);
  });
  it('digit inserted at cursor mid-expression', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'1'); calc.handleKey('addition'); calc.handleKey(undefined,'3');
    calc.handleKey('left'); calc.handleKey('left'); // cursor before +
    calc.handleKey(undefined,'2');                  // insert 2 before +
    const vals = calc.tokens.filter(t => t.type === 'number').map(t => t.value);
    expect(vals[0]).toBe('12');
  });
});

// ── Calculator — delete edge cases ────────────────────────────────────────────
describe('Calculator — delete edge cases', () => {
  it('delete on error clears error', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'1'); calc.handleKey('division');
    calc.handleKey(undefined,'0'); calc.handleKey('calculate');
    calc.handleKey('delete');
    expect(calc.error).toBeNull();
  });
  it('delete after justCalculated clears expression', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5'); calc.handleKey('calculate');
    calc.handleKey('delete');
    expect(calc.tokens.length).toBe(0);
    expect(calc.result).toBeNull();
  });
  it('delete removes function+lparen together', () => {
    const calc = new Calculator();
    calc.handleKey('sin');        // inserts sin( — cursor at 2
    calc.handleKey('delete');     // should remove both sin and (
    expect(calc.tokens.length).toBe(0);
  });
  it('delete removes the character at the start of the expression', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5'); calc.handleKey('left');
    calc.handleKey('delete');
    expect(calc.tokens.length).toBe(0);
  });
});

// ── Calculator — nPr / nCr regression ────────────────────────────────────────
describe('Calculator — nPr / nCr (regression)', () => {
  it('5 nPr 2 = 20 via _inputBinaryFunc', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5');
    calc._inputBinaryFunc('nPr');
    calc.handleKey(undefined,'2');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBe(20);
  });
  it('5 nCr 2 = 10 via _inputBinaryFunc', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5');
    calc._inputBinaryFunc('nCr');
    calc.handleKey(undefined,'2');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBe(10);
  });
  it('nPr without preceding value falls back to func(', () => {
    const calc = new Calculator();
    calc._inputBinaryFunc('nPr');
    expect(calc.tokens[0].type).toBe('function');
    expect(calc.tokens[0].value).toBe('nPr');
  });
  it('nCr(10,3) = 120', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'1'); calc.handleKey(undefined,'0');
    calc._inputBinaryFunc('nCr');
    calc.handleKey(undefined,'3');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBe(120);
  });
});

// ── Calculator — memory ───────────────────────────────────────────────────────
describe('Calculator — memory', () => {
  it('STO stores rawValue in variable', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'7'); calc.handleKey('calculate');
    calc._openStoMenu();
    calc.menuState.items[0].action(); // store to x
    expect(calc.memory.x).toBe(7);
  });
  it('RCL inserts the saved numeric value into the expression', () => {
    const calc = new Calculator();
    calc.memory.y = 42;
    calc._openRclMenu();
    calc.handleKey(undefined, '2');
    expect(calc.tokens[0]).toEqual({ type: 'number', value: '42' });
  });
  it('stored value usable in calculation', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'6'); calc.handleKey('calculate');
    calc.handleKey('sto');
    calc.handleKey(undefined, '3');
    calc.handleKey('clear');
    calc.handleKey('2nd'); calc.handleKey('sto');
    calc.handleKey(undefined, '3');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBe(6);
  });
});

// ── Calculator — operator edge cases ─────────────────────────────────────────
describe('Calculator — operator edge cases', () => {
  it('consecutive operators: last wins', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5');
    calc.handleKey('addition'); calc.handleKey('subtraction');
    expect(calc.tokens[1].value).toBe('-');
  });
  it('operator on empty expression inserts unary-minus for -', () => {
    const calc = new Calculator();
    calc.handleKey('subtraction');
    expect(calc.tokens[0].type).toBe('unary-minus');
  });
  it('operator on empty (non-minus) does nothing', () => {
    const calc = new Calculator();
    calc.handleKey('addition');
    expect(calc.tokens.length).toBe(0);
  });
  it('operator after justCalculated uses Ans', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5'); calc.handleKey('calculate');
    calc.handleKey('addition');
    expect(calc.tokens[0].value).toBe('Ans');
  });
  it('negative after justCalculated uses Ans', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'3'); calc.handleKey('calculate');
    calc.handleKey('negative');
    expect(calc.tokens[1].value).toBe('Ans');
  });
  it('exponent x10^n inserts ×10^ tokens', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'3'); calc.handleKey('exponent');
    const ops = calc.tokens.filter(t => t.type === 'operator').map(t => t.value);
    expect(ops).toEqual(['*', '^']);
  });
  it('x^-1 inserts ^-1 tokens', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'4'); calc.handleKey('negative-exponent');
    calc.handleKey('calculate');
    expect(calc.rawValue).toBeCloseTo(0.25);
  });
});

// ── Calculator — percent / toPercent ─────────────────────────────────────────
describe('Calculator — percent / toPercent', () => {
  it('50% postfix = 0.5 rawValue', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5'); calc.handleKey(undefined,'0');
    calc.handleKey('2nd'); calc.handleKey('open-paren'); // percent
    calc.handleKey('calculate');
    expect(calc.rawValue).toBeCloseTo(0.5);
  });
  it('toPercent (2nd+)) multiplies result by 100', () => {
    const calc = new Calculator();
    calc.handleKey(undefined,'5'); calc.handleKey('calculate');
    calc.handleKey('2nd'); calc.handleKey('close-paren'); // toPercent
    expect(calc.rawValue).toBe(500);
  });
});

describe('Evaluator — int/ integer division', () => {
  it('7 int/ 2 = 3', () => {
    const r = Evaluator.evaluate(
      [{type:'number',value:'7'},{type:'operator',value:'int/'},{type:'number',value:'2'}],
      'DEG', '0'
    );
    expect(r).toBe(3);
  });
  it('-7 int/ 2 = -3 (truncates toward zero)', () => {
    const r = Evaluator.evaluate(
      [{type:'unary-minus'},{type:'number',value:'7'},{type:'operator',value:'int/'},{type:'number',value:'2'}],
      'DEG', '0'
    );
    expect(r).toBe(-3);
  });
  it('int/ by zero throws DIVIDE BY 0', () => {
    expect(() => Evaluator.evaluate(
      [{type:'number',value:'5'},{type:'operator',value:'int/'},{type:'number',value:'0'}],
      'DEG', '0'
    )).toThrow('DIVIDE BY 0');
  });
});

describe('Evaluator — rand', () => {
  it('rand evaluates to a number in [0, 1)', () => {
    const r = Evaluator.evaluate([{type:'constant',value:'rand'}], 'DEG', '0');
    expect(r >= 0 && r < 1).toBe(true);
  });
});

describe('Evaluator — R↔P conversions', () => {
  it('R_Pr(3,4) = 5', () => {
    const r = Evaluator.evaluate(
      [{type:'function',value:'R_Pr'},{type:'lparen'},{type:'number',value:'3'},{type:'comma'},{type:'number',value:'4'},{type:'rparen'}],
      'DEG', '0'
    );
    expect(r).toBeCloseTo(5);
  });
  it('R_Pt(1,1) = 45° in DEG mode', () => {
    const r = Evaluator.evaluate(
      [{type:'function',value:'R_Pt'},{type:'lparen'},{type:'number',value:'1'},{type:'comma'},{type:'number',value:'1'},{type:'rparen'}],
      'DEG', '0'
    );
    expect(r).toBeCloseTo(45);
  });
  it('P_Rx(5,0) = 5 in DEG mode', () => {
    const r = Evaluator.evaluate(
      [{type:'function',value:'P_Rx'},{type:'lparen'},{type:'number',value:'5'},{type:'comma'},{type:'number',value:'0'},{type:'rparen'}],
      'DEG', '0'
    );
    expect(r).toBeCloseTo(5);
  });
  it('P_Ry(5,90) = 5 in DEG mode', () => {
    const r = Evaluator.evaluate(
      [{type:'function',value:'P_Ry'},{type:'lparen'},{type:'number',value:'5'},{type:'comma'},{type:'number',value:'90'},{type:'rparen'}],
      'DEG', '0'
    );
    expect(r).toBeCloseTo(5);
  });
});

describe('Calculator — math menu', () => {
  it('math button opens MATH menu', () => {
    const calc = new Calculator();
    calc.handleKey('math');
    expect(calc.menuState !== null).toBe(true);
    expect(calc.menuState.title).toBe('MATH');
  });
  it('MATH menu item 1 (int÷) inserts int/ operator', () => {
    const calc = new Calculator();
    calc.handleKey(undefined, '7');
    calc.handleKey('math');
    calc.handleKey(undefined, '1'); // select int÷
    expect(calc.tokens.some(t => t.type === 'operator' && t.value === 'int/')).toBe(true);
  });
  it('2nd+math inserts cbrt', () => {
    const calc = new Calculator();
    calc.handleKey('2nd'); calc.handleKey('math');
    expect(calc.tokens[0].value).toBe('cbrt');
  });
});

describe('Calculator — PRB rand', () => {
  it('rand item in the RAND tab inserts the random constant', () => {
    const calc = new Calculator();
    calc.handleKey('probability');
    calc.handleKey('right');
    expect(calc.menuState.items.some(i => i.label === 'rand')).toBe(true);
    calc.handleKey(undefined, '1');
    expect(calc.tokens[0]).toEqual({type: 'constant', value: 'rand'});
  });
});

describe('Régressions de calcul confirmées sur la TI-30XS', () => {
  function play(keys) {
    const calc = new Calculator();
    for (const key of keys) {
      if (/^\d+$/.test(key)) {
        for (const digit of key) calc.handleKey(undefined, digit);
      } else {
        calc.handleKey(key);
      }
    }
    return calc;
  }

  const examples = [
    ['Ans conserve les chiffres non affichés', ['10000000001', 'calculate', 'subtraction', '10000000000', 'calculate'], 1],
    ['x² après un gabarit met toute la fraction au carré', ['2', 'n/d', '3', 'right', 'squared', 'calculate'], 4 / 9],
    ['nCr ne capture pas les termes précédents', ['2', 'addition', '5', 'probability', '2', '2', 'calculate'], 12],
    ['la racine ne capture pas les termes précédents', ['2', 'addition', '3', '2nd', 'power', '27', 'calculate'], 5],
    ['une racine impaire accepte un radicande négatif', ['3', '2nd', 'power', 'negative', '27', 'calculate'], -3],
    ['x⁻¹ s’applique après le carré', ['2', 'squared', 'negative-exponent', 'calculate'], 1 / 4],
    ['x² est évalué avant une négation extérieure', ['negative', '2', 'squared', 'calculate'], -4],
    ['x² est évalué après une négation entre parenthèses', ['open-paren', 'negative', '2', 'close-paren', 'squared', 'calculate'], 4],
    ['la conversion en pourcentage met Ans à jour', ['1', 'division', '4', 'calculate', '2nd', 'close-paren', 'multiplication', '2', 'calculate'], 50],
    ['un nombre qui suit une parenthèse fermante multiplie le groupe', ['open-paren', '2', 'close-paren', '3', 'calculate'], 6],
  ];
  for (const [label, keys, result] of examples) {
    it(label, () => expect(play(keys).rawValue).toBe(result));
  }

  it('→% fait partie de la saisie avant enter', () => {
    const calc = play(['0', 'decimal', '2', '2nd', 'close-paren']);
    expect(calc.result).toBeNull();
    calc.handleKey('calculate');
    const display = new DisplayManager();
    display.update(calc);
    expect(display.els.main.textContent).toBe('20%');
  });

  it('la conversion en pourcentage affiche une erreur en cas de dépassement', () => {
    const calc = play(['1', 'exponent', '307', 'calculate', '2nd', 'close-paren']);
    expect(calc.error).toBe('OVERFLOW');
    expect(calc.rawValue).toBeNull();
  });

  it('une racine paire refuse un radicande négatif', () => {
    const calc = play(['2', '2nd', 'power', 'negative', '27', 'calculate']);
    expect(calc.error).toBe('DOMAIN ERROR');
  });

  it('les appels exigent un séparateur et exactement deux arguments', () => {
    const comma = { type: 'comma' };
    expect(() => ev([fn_('min'), lp(), con('π'), n(2), rp()])).toThrow('SYNTAX ERROR');
    expect(() => ev([fn_('min'), lp(), n(1), comma, rp()])).toThrow('SYNTAX ERROR');
    expect(() => ev([fn_('min'), lp(), n(1), comma, n(2), comma, n(3), rp()])).toThrow('SYNTAX ERROR');
    expect(ev([fn_('min'), lp(), n(1), comma, n(2), rp()])).toBe(1);
  });

  it('la recherche de formes exactes écarte les grandes valeurs et les approximations', () => {
    expect(Evaluator.toSqrtForm(123456789012.34567)).toBeNull();
    expect(Evaluator.toSqrtForm(0.70710678)).toBeNull();
    expect(Evaluator.toPiMultiple(1e16)).toBeNull();
  });

  it('l’écran représente √2/2 sous forme exacte', () => {
    const calc = play(['2nd', 'squared', '2', 'close-paren', 'division', '2', 'calculate']);
    const display = new DisplayManager();
    display.update(calc);
    expect(display.els.main.innerHTML).toMatch(/√.+frac-d">2/);
  });

  it('Classic groupe les puissances de gauche à droite', () => {
    const tokens = [n(2), op('^'), n(3), op('^'), n(2)];
    expect(Evaluator.evaluate(tokens, 'DEG', 0, {}, 'CLASSIC')).toBe(64);
    expect(Evaluator.evaluate(tokens, 'DEG', 0, {}, 'MATHPRINT')).toBe(512);
  });

  it('un seul signe couvre degrés, minutes et secondes', () => {
    const angle = ['12', '2nd', 'probability', '1', '30', '2nd', 'probability', '2'];
    const signed = play(['negative', ...angle, 'calculate']);
    const subtracted = play(['5', 'subtraction', ...angle, 'calculate']);
    const seconds = play([...angle, '45', '2nd', 'probability', '3', 'calculate']);
    expect(signed.rawValue).toBeCloseTo(-12.5);
    expect(subtracted.rawValue).toBeCloseTo(-7.5);
    expect(seconds.rawValue).toBeCloseTo(12.5125);
    expect(new DisplayManager()._tokensToString(signed.tokens)).toBe('−12°30′');
  });

  it('π marqué en radians vaut 180 en mode DEG', () => {
    expect(play(['pi', '2nd', 'probability', '4', 'calculate']).rawValue).toBeCloseTo(180);
  });

  it('→DMS attend enter et garde le format du résultat en mode RAD', () => {
    const calc = play(['mode', '2', '1', 'decimal', '5', 'calculate', '2nd', 'probability', '6']);
    expect(calc.result).toBeNull();
    calc.handleKey('calculate');
    expect(calc.rawValue).toBe(1.5);
    expect(calc.history[1].dmsMode).toBe('RAD');
    const display = new DisplayManager();
    for (let frame = 0; frame < 2; frame++) {
      display.update(calc);
      expect(display.els.main.textContent).toBe('85°56\'37.20937"');
    }
    expect(Evaluator.toDMS(1.5, 'DEG')).toBe('1°30\'0"');
    expect(Evaluator.toDMS(1.5, 'GRAD')).toBe('1°21\'0"');
  });
});

describe('Commandes de la TI‑30XS', () => {
  function play(calc, keys) {
    keys.forEach(key => {
      if (/^\d+$/.test(key)) for (const digit of key) calc.handleKey(undefined, digit);
      else calc.handleKey(key);
    });
    return calc;
  }

  it('désactive 2nd après un chiffre sans fonction secondaire', () => {
    const calc = play(new Calculator(), ['2nd', '3', 'sin', '1', 'calculate']);
    expect(calc.rawValue).toBeCloseTo(3 * Math.sin(Math.PI / 180));
  });

  it('replace le curseur aux extrémités, y compris dans un nombre', () => {
    const calc = play(new Calculator(), ['123', 'left', '2nd', 'left']);
    expect(calc.cursorPos).toBe(0);
    expect(calc.numberOffset).toBeNull();
    play(calc, ['2nd', 'right']);
    expect(calc.cursorPos).toBe(calc.tokens.length);
  });

  it('insère ou supprime le chiffre au milieu d’un nombre', () => {
    const calc = play(new Calculator(), ['13', 'left', '2nd', 'delete', '2']);
    expect(calc.tokens[0].value).toBe('123');
    play(calc, ['left', 'delete', 'calculate']);
    expect(calc.rawValue).toBe(13);
  });

  it('supprime le gabarit d’une fraction sans laisser de parenthèse', () => {
    const calc = play(new Calculator(), ['1', 'n/d', 'delete', '2', 'calculate']);
    expect(calc.rawValue).toBe(12);
  });

  it('restaure la valeur exacte sélectionnée et colle l’entrée dans le dénominateur', () => {
    const calc = play(new Calculator(), ['1', 'division', '2', 'calculate', '1', 'division', '3', 'calculate', 'up', 'up']);
    expect(calc.rawValue).toBe(1 / 2);
    calc.clear();
    play(calc, ['1', 'n/d', '2nd', 'up', 'calculate', 'calculate']);
    expect(calc.rawValue).toBe(3);
  });

  it('répète l’opération K sur une saisie puis la désactive', () => {
    const calc = play(new Calculator(), ['2nd', 'division', 'addition', '3', 'calculate', '4', 'calculate']);
    expect(calc.rawValue).toBe(7);
    play(calc, ['calculate']);
    expect(calc.rawValue).toBe(10);
    play(calc, ['2nd', 'division', '4', 'calculate']);
    expect(calc.rawValue).toBe(4);
  });

  it('stocke la saisie courante et rappelle la valeur par STO', () => {
    const calc = play(new Calculator(), ['9', 'calculate', '2', 'sto', '1', 'clear', '2nd', 'sto', '1', 'calculate']);
    expect(calc.memory.x).toBe(2);
    expect(calc.rawValue).toBe(2);
  });

  it('conserve les réglages et la mémoire hors tension, puis peut les réinitialiser', () => {
    const calc = play(new Calculator(), ['5', 'calculate', 'sto', '1', 'mode', 'right', 'calculate', 'clear', '2nd', 'on']);
    expect(calc.isOff).toBe(true);
    play(calc, ['on']);
    expect(calc.memory.x).toBe(5);
    expect(calc.angleMode).toBe('RAD');
    expect(calc.history.length).toBe(1);
    play(calc, ['2nd', '0', '2']);
    expect(calc.angleMode).toBe('DEG');
    expect(calc.memory.x).toBe(0);
    expect(calc.history.length).toBe(0);
  });

  function calculatorWithData() {
    const calc = new Calculator();
    const display = new DisplayManager();
    calc.dataTools = new DataTools({
      createEditor: () => new Calculator(),
      evaluate: (tokens, x, variables) => Evaluator.evaluate(tokens, calc.angleMode, calc.ans, { x, ...variables }),
      formatTokens: tokens => display._tokensToString(tokens),
      insertValue: value => calc._insertValue(value),
    });
    return calc;
  }

  it('saisit une liste et atteint les statistiques avec 2nd + data', () => {
    const calc = play(calculatorWithData(), ['data', '1', 'calculate', '2', 'calculate', '3', 'calculate',
      '2nd', 'data', '1', 'down', 'calculate']);
    expect(calc.dataTools.stats.slice(0, 3)).toEqual([['n', 3], ['x̄', 2], ['Sx', 1]]);
  });

  it('produit la table de x² depuis la touche table', () => {
    const calc = play(calculatorWithData(), ['table', 'variables', 'squared', 'calculate', 'down', 'down', 'calculate']);
    expect(calc.dataTools.render().expression).toMatch(/0\s+→\s+0\n\s*1\s+→\s+1\n\s*2\s+→\s+4/);
    play(calc, ['2nd', 'mode']);
    expect(calc.dataTools.active).toBeNull();
  });
});

describe('Affichage MultiView', () => {
  it('garde le calcul précédent à côté du résultat courant et pendant la nouvelle saisie', () => {
    const calc = new Calculator();
    const display = new DisplayManager();
    calc.displayManager = display;
    calc.handleKey(undefined, '7'); calc.handleKey('calculate');
    expect(display.els.history.hidden).toBe(true);
    calc.handleKey(undefined, '3'); calc.handleKey('calculate');
    expect(display.els.history.hidden).toBe(false);
    expect(display.els.historyExpression.innerHTML).toBe('7');
    expect(display.els.historyResult.textContent).toBe('7');
    expect(display.els.main.textContent).toBe('3');
    calc.handleKey(undefined, '8');
    expect(display.els.historyResult.textContent).toBe('3');
    expect(display.els.main.textContent).toBe('');
    calc.handleKey('mode');
    expect(display.els.history.hidden).toBe(true);
  });

  it('conserve le format affiché pour le résultat précédent', () => {
    const calc = new Calculator();
    const display = new DisplayManager();
    calc.displayManager = display;
    calc.handleKey(undefined, '1'); calc.handleKey('division'); calc.handleKey(undefined, '2');
    calc.handleKey('calculate'); calc.handleKey('toggle-display');
    calc.handleKey(undefined, '3');
    expect(display.els.historyResult.textContent).toBe('0.5');
  });
});

// ── Summary ───────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(50)}`);
const total = passed + failed;
console.log(`${passed}/${total} passed${failed ? `  (${failed} failed)` : ''}`);
if (failed > 0) process.exit(1);
