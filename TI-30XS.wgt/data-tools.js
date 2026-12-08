class DataTools {
  static MAX_LIST_LENGTH = 42;

  constructor({ createEditor, evaluate, formatTokens, insertValue = () => {} }) {
    this.createEditor = createEditor;
    this.evaluate = evaluate;
    this.formatTokens = formatTokens;
    this.insertValue = insertValue;
    this.reset();
  }

  reset() {
    this.lists = [[], [], []];
    this.formulas = [null, null, null];
    this.stats = [];
    this.table = { tokens: [], start: 0, step: 1, manual: false };
    this.row = 0;
    this.column = 0;
    this.close();
  }

  close() {
    this.active = null;
    this.view = null;
    this.editor = null;
    this.error = '';
  }

  open(mode) {
    this.active = mode;
    this.editor = null;
    this.error = '';
    this.selection = 0;
    switch (mode) {
      case 'data':
        this.view = 'cells';
        this._limitRow();
        break;
      case 'stats':
        this.view = 'stats-menu';
        break;
      case 'table':
        this.view = 'table-expression';
        this._edit(this.table.tokens);
        break;
    }
  }

  handleKey(action, raw) {
    if (!this.active) return false;
    const digit = action === 'zero' ? '0' : !action && /^\d$/.test(raw) ? raw : null;
    this.error = '';
    try {
      this._handleKey(action, raw, digit);
    } catch (error) {
      this.error = error.type || error.message;
    }
    return true;
  }

  _handleKey(action, raw, digit) {
    if (action === 'stats' || action === 'table' && this.active !== 'table') {
      this.open(action);
      return;
    }
    if (action === 'data' && this.active !== 'data') {
      this.open('data');
      return;
    }
    if (action === 'quit' || action === 'off') {
      this.close();
      return;
    }
    switch (this.view) {
      case 'cells': this._handleCell(action, raw, digit); break;
      case 'list-menu': this._handleListMenu(action, digit); break;
      case 'list-formula': this._handleListFormula(action, raw, digit); break;
      case 'formula-list': this._choose(action, digit, 3, index => this._insertList(index), () => { this.view = 'list-formula'; }); break;
      case 'stats-menu': this._handleStatsMenu(action, digit); break;
      case 'stats-settings': this._handleStatsSettings(action, digit); break;
      case 'stats-results': this._handleStatResults(action, digit); break;
      case 'prediction': this._handlePrediction(action, raw, digit); break;
      case 'table-expression': this._handleTableExpression(action, raw, digit); break;
      case 'table-settings': this._handleTableSettings(action, raw, digit); break;
      case 'table-values': this._handleTableValues(action, raw, digit); break;
    }
  }

  _edit(tokens = []) {
    this.editor = this.createEditor();
    this.editor.tokens = tokens.map(token => ({ ...token }));
    this.editor.cursorPos = tokens.length;
  }

  _editorKey(action, raw, digit) {
    if (!this.editor) this._edit();
    if (digit !== null) {
      this.editor.handleKey(undefined, digit);
    } else {
      this.editor.handleKey(action, raw);
    }
  }

  _formulaTokens() {
    const tokens = this.editor.tokens.map(token => ({ ...token }));
    let open = 0;
    for (const token of tokens) {
      if (token.type === 'lparen') open++;
      if (token.type === 'rparen') open--;
    }
    while (open-- > 0) tokens.push({ type: 'rparen' });
    return tokens;
  }

  _value() {
    return this.evaluate(this._formulaTokens());
  }

  _readList(column, formulas = this.formulas, path = []) {
    const formula = formulas[column];
    if (!formula) return this.lists[column];
    if (path.includes(column)) throw new Error('Dépendance circulaire');
    const inputs = [...new Set(formula.flatMap(token => {
      const match = token.type === 'constant' && /^L([1-3])$/.exec(token.value);
      return match ? [Number(match[1]) - 1] : [];
    }))];
    if (!inputs.length) throw new Error('Indiquer au moins une liste');
    const lists = inputs.map(index => this._readList(index, formulas, [...path, column]));
    if (lists.some(list => list.length !== lists[0].length)) throw new Error('Listes de tailles différentes');
    return lists[0].map((_, row) => {
      const variables = Object.fromEntries(inputs.map((index, i) => [`L${index + 1}`, lists[i][row]]));
      return this.evaluate(formula, undefined, variables);
    });
  }

  _limitRow() {
    let length = 0;
    try {
      length = this._readList(this.column).length;
    } catch (error) {
      this.error = error.type || error.message;
    }
    this.row = Math.max(0, Math.min(this.row, length, DataTools.MAX_LIST_LENGTH - 1));
  }

  _handleCell(action, raw, digit) {
    if (action === 'data') {
      this.view = 'list-menu';
      this.selection = 0;
      return;
    }
    if (action === 'clear') {
      if (this.editor) this.editor = null;
      else this.close();
      return;
    }
    if (this.editor?.menuState) {
      this._editorKey(action, raw, digit);
      return;
    }
    if (digit === null && ['calculate', 'up', 'down', 'left', 'right'].includes(action)) {
      if (this.editor?.tokens.length && ['left', 'right'].includes(action)) {
        this._editorKey(action, raw, digit);
        return;
      }
      if (this.editor?.tokens.length) {
        this.lists[this.column][this.row] = this._value();
        this.stats = [];
      }
      this.editor = null;
      if (action === 'calculate' || action === 'down') this.row++;
      if (action === 'up') this.row--;
      if (action === 'left' || action === 'right') {
        this.column = Math.max(0, Math.min(2, this.column + (action === 'left' ? -1 : 1)));
      }
      this._limitRow();
      return;
    }
    if (action === '2nd') return;
    if (this.formulas[this.column]) throw new Error('Liste calculée · modifier la formule');
    if (action === 'delete' && !this.editor?.tokens.length) {
      this.lists[this.column].splice(this.row, 1);
      this.stats = [];
      return;
    }
    if (action === 'ins' && !this.editor) {
      this._edit();
      return;
    }
    this._editorKey(action, raw, digit);
  }

  _choose(action, digit, length, select, back) {
    if (action === 'clear') back();
    else if (action === 'up' || action === 'down') {
      this.selection = Math.max(0, Math.min(length - 1, this.selection + (action === 'up' ? -1 : 1)));
    } else if (action === 'calculate') select(this.selection);
    else if (digit !== null && Number(digit) >= 1 && Number(digit) <= length) select(Number(digit) - 1);
  }

  _handleListMenu(action, digit) {
    if (action === 'data') {
      this.view = 'cells';
      return;
    }
    this._choose(action, digit, 4, item => {
      if (item === 1) {
        this._edit(this.formulas[this.column] || []);
        this.view = 'list-formula';
        return;
      }
      if (item === 0) {
        this.lists[this.column] = [];
        this.formulas[this.column] = null;
      }
      if (item === 2 && this.formulas[this.column]) {
        this.lists[this.column] = this._readList(this.column);
        this.formulas[this.column] = null;
      }
      if (item === 3) {
        this.lists = [[], [], []];
        this.formulas = [null, null, null];
      }
      this.stats = [];
      this.editor = null;
      this.view = 'cells';
      this._limitRow();
    }, () => { this.view = 'cells'; });
  }

  _insertList(index) {
    this.editor._inputConstant(`L${index + 1}`);
    this.view = 'list-formula';
  }

  _handleListFormula(action, raw, digit) {
    if (action === 'data') {
      this.selection = 0;
      this.view = 'formula-list';
      return;
    }
    if (action === 'clear') {
      this.editor = null;
      this.view = 'cells';
      return;
    }
    if (action === 'calculate' && !this.editor.menuState) {
      const formulas = this.formulas.slice();
      formulas[this.column] = this._formulaTokens();
      this._readList(this.column, formulas);
      this.formulas = formulas;
      this.stats = [];
      this.editor = null;
      this.view = 'cells';
      this._limitRow();
      return;
    }
    if (action !== '2nd') this._editorKey(action, raw, digit);
  }

  _handleStatsMenu(action, digit) {
    this._choose(action, digit, this.stats.length ? 3 : 2, choice => {
      this.selection = 0;
      if (choice === 2) {
        this.view = 'stats-results';
        return;
      }
      this.statsMode = choice + 1;
      this.statsLists = [0, this.statsMode === 1 ? -1 : 1];
      this.view = 'stats-settings';
    }, () => this.close());
  }

  _handleStatsSettings(action, digit) {
    if (action === 'clear') {
      this.view = 'stats-menu';
      this.selection = 0;
      return;
    }
    if (action === 'up' || action === 'down') {
      this.selection = Math.max(0, Math.min(1, this.selection + (action === 'up' ? -1 : 1)));
      return;
    }
    if (action === 'calculate') {
      if (this.selection === 0) this.selection = 1;
      else this._calculateStats();
      return;
    }
    const lowest = this.statsMode === 1 && this.selection === 1 ? -1 : 0;
    if (action === 'left' || action === 'right') {
      const next = this.statsLists[this.selection] + (action === 'left' ? -1 : 1);
      this.statsLists[this.selection] = Math.max(lowest, Math.min(2, next));
    } else if (digit !== null && Number(digit) - 1 >= lowest && Number(digit) <= 3) {
      this.statsLists[this.selection] = Number(digit) - 1;
    }
  }

  _calculateStats() {
    const [xIndex, otherIndex] = this.statsLists;
    const x = this._readList(xIndex);
    const other = otherIndex < 0 ? x.map(() => 1) : this._readList(otherIndex);
    if (!x.length || x.length !== other.length) throw new Error('Listes vides ou de tailles différentes');

    if (this.statsMode === 1) {
      if (other.some(value => value < 0 || value > 99)) throw new Error('Fréquences entre 0 et 99');
      const weights = x.map((value, i) => ({ value, weight: other[i] })).filter(value => value.weight > 0);
      const n = weights.reduce((sum, item) => sum + item.weight, 0);
      if (!n) throw new Error('Fréquence totale nulle');
      const summary = this._summary(weights, n);
      const integers = weights.every(item => Number.isInteger(item.weight));
      this.stats = [
        ['n', n], ['x̄', summary.mean],
        ['Sx', integers && n > 1 ? Math.sqrt(summary.deviation / (n - 1)) : NaN],
        ['σx', Math.sqrt(summary.deviation / n)], ['Σx', summary.sum], ['Σx²', summary.squares],
        ...this._quartiles(weights, n, integers),
      ];
    } else {
      const n = x.length;
      const xs = this._summary(x.map(value => ({ value, weight: 1 })), n);
      const ys = this._summary(other.map(value => ({ value, weight: 1 })), n);
      const xy = x.reduce((sum, value, i) => sum + value * other[i], 0);
      const covariance = x.reduce((sum, value, i) => sum + (value - xs.mean) * (other[i] - ys.mean), 0);
      const slope = covariance / xs.deviation;
      const intercept = ys.mean - slope * xs.mean;
      this.stats = [
        ['n', n], ['x̄', xs.mean], ['ȳ', ys.mean],
        ['Sx', Math.sqrt(xs.deviation / (n - 1))], ['Sy', Math.sqrt(ys.deviation / (n - 1))],
        ['σx', Math.sqrt(xs.deviation / n)], ['σy', Math.sqrt(ys.deviation / n)],
        ['Σx', xs.sum], ['Σy', ys.sum], ['Σx²', xs.squares], ['Σy²', ys.squares], ['Σxy', xy],
        ['a', slope], ['b', intercept], ['r', covariance / (Math.sqrt(xs.deviation) * Math.sqrt(ys.deviation))],
        ['MinX', x.reduce((a, b) => Math.min(a, b))], ['MaxX', x.reduce((a, b) => Math.max(a, b))],
        ['MinY', other.reduce((a, b) => Math.min(a, b))], ['MaxY', other.reduce((a, b) => Math.max(a, b))],
      ];
      if (Number.isFinite(slope) && Number.isFinite(intercept)) {
        this.stats.push(['ŷ(x)', value => slope * value + intercept]);
        if (slope !== 0) this.stats.push(['x̂(y)', value => (value - intercept) / slope]);
      }
    }
    this.selection = 0;
    this.view = 'stats-results';
  }

  _summary(weights, count) {
    const sum = weights.reduce((total, { value, weight }) => total + value * weight, 0);
    const mean = weights.reduce((total, { value, weight }) => total + value * (weight / count), 0);
    const squares = weights.reduce((total, { value, weight }) => total + value * value * weight, 0);
    const deviation = weights.reduce((total, { value, weight }) => total + (value - mean) ** 2 * weight, 0);
    return { sum, mean, squares, deviation };
  }

  _quartiles(weights, count, integer) {
    const sorted = weights.slice().sort((a, b) => a.value - b.value);
    const rank = position => {
      let total = 0;
      for (const { value, weight } of sorted) {
        total += weight;
        if (total >= position) return value;
      }
      return sorted[sorted.length - 1].value;
    };
    const median = (first, last) => {
      const middle = (first + last) / 2;
      return rank(Math.floor(middle)) / 2 + rank(Math.ceil(middle)) / 2;
    };
    const half = Math.floor(count / 2);
    const lower = integer && half ? median(1, half) : rank(count / 4);
    const center = integer ? median(1, count) : rank(count / 2);
    const upper = integer && half ? median(count - half + 1, count) : rank(count * 3 / 4);
    return [
      ['MinX', sorted[0].value], ['Q1', lower], ['Med', center],
      ['Q3', upper], ['MaxX', sorted[sorted.length - 1].value],
    ];
  }

  _handleStatResults(action, digit) {
    this._choose(action, digit, this.stats.length, index => {
      const value = this.stats[index][1];
      if (typeof value === 'function') {
        this.selection = index;
        this._edit();
        this.view = 'prediction';
        return;
      }
      if (!Number.isFinite(value)) throw new Error('Valeur non définie');
      this.close();
      this.insertValue(value);
    }, () => {
      this.view = 'stats-menu';
      this.selection = 0;
    });
  }

  _handlePrediction(action, raw, digit) {
    if (action === 'clear') {
      this.editor = null;
      this.view = 'stats-results';
    } else if (action === 'calculate' && !this.editor.menuState) {
      const result = this.stats[this.selection][1](this._value());
      if (!Number.isFinite(result)) throw new Error('Valeur non définie');
      this.close();
      this.insertValue(result);
    } else if (action !== '2nd') this._editorKey(action, raw, digit);
  }

  _handleTableExpression(action, raw, digit) {
    if (action === 'clear' && !this.editor.tokens.length) {
      this.close();
      return;
    }
    if (action === 'table') return;
    if (action === 'variables' && !this.editor.menuState) {
      this.editor._inputConstant('x');
      return;
    }
    if (action === 'calculate' && !this.editor.menuState) {
      const tokens = this._formulaTokens();
      if (!tokens.length) throw new Error('Saisir une fonction');
      try {
        this.evaluate(tokens, 1);
      } catch (error) {
        if (!/DOMAIN|DIVIDE BY 0|OVERFLOW/.test(error.type || error.message)) throw error;
      }
      this.table.tokens = tokens;
      this.editor = null;
      this.selection = 0;
      this.view = 'table-settings';
      return;
    }
    if (action !== '2nd') this._editorKey(action, raw, digit);
  }

  _handleTableSettings(action, raw, digit) {
    if (action === 'table' || action === 'clear' && !this.editor) {
      this.open('table');
      return;
    }
    if (action === 'clear') {
      this.editor = null;
      return;
    }
    if (action === 'calculate' || action === 'down' || action === 'up') {
      if (this.editor?.menuState) {
        this._editorKey(action, raw, digit);
        return;
      }
      if (this.editor?.tokens.length) {
        const value = this._value();
        if (this.selection === 1 && value === 0) throw new Error('Le pas doit être non nul');
        this.table[this.selection === 0 ? 'start' : 'step'] = value;
      }
      this.editor = null;
      if (action === 'calculate' && this.selection === 2) {
        this.view = 'table-values';
        this.tableIndex = 0;
        this.manualInputs = [];
      } else {
        this.selection = Math.max(0, Math.min(2, this.selection + (action === 'up' ? -1 : 1)));
      }
      return;
    }
    if (this.selection === 2) {
      if (action === 'left' || action === 'right') this.table.manual = action === 'right';
      if (digit === '1' || digit === '2') this.table.manual = digit === '2';
    } else if (action !== '2nd') this._editorKey(action, raw, digit);
  }

  _handleTableValues(action, raw, digit) {
    if (action === 'table') {
      this.open('table');
      return;
    }
    if (action === 'clear' && !this.editor) {
      this.selection = 2;
      this.view = 'table-settings';
      return;
    }
    if (!this.table.manual) {
      if (action === 'up' || action === 'down') this.tableIndex += action === 'up' ? -1 : 1;
      return;
    }
    if (action === 'clear') {
      this.editor = null;
      return;
    }
    if (!this.editor && (action === 'up' || action === 'down')) {
      this.tableIndex = Math.max(0, Math.min(this.manualInputs.length, this.tableIndex + (action === 'up' ? -1 : 1)));
      return;
    }
    if (action === 'calculate' && !this.editor?.menuState) {
      if (this.editor?.tokens.length) this.manualInputs[this.tableIndex] = this._value();
      this.editor = null;
      this.tableIndex = Math.min(this.manualInputs.length, this.tableIndex + 1);
      return;
    }
    if (action !== '2nd') this._editorKey(action, raw, digit);
  }

  _number(value) {
    if (typeof value === 'function') return '…';
    return Number.isFinite(value) ? String(Number(value.toPrecision(10))) : '—';
  }

  _inputText() {
    if (!this.editor?.tokens.length) return '';
    const { tokens, cursorPos } = this.editor;
    return this.formatTokens(tokens.slice(0, cursorPos)) + '│' + this.formatTokens(tokens.slice(cursorPos));
  }

  _menuText(items, selected = this.selection) {
    const start = Math.max(0, Math.min(selected - 1, items.length - 3));
    return items.slice(start, start + 3).map((text, index) => {
      const item = index + start;
      return `${item === selected ? '› ' : '  '}${text}`;
    }).join('\n');
  }

  render() {
    if (!this.active) return null;
    const input = this._inputText();
    const views = {
      'cells': () => this._renderCells(input),
      'list-menu': () => ({ title: `Liste L${this.column + 1}`, expression: this._menuText(['Vider la liste', 'Modifier la formule', 'Retirer la formule', 'Vider toutes les listes']), result: 'enter · sélectionner' }),
      'list-formula': () => ({ title: 'Formule de liste', expression: `L${this.column + 1} = ${input || '▯'}`, result: 'data · insérer une liste' }),
      'formula-list': () => ({ title: 'Insérer une liste', expression: this._menuText(['L1', 'L2', 'L3']), result: 'enter · insérer' }),
      'stats-menu': () => ({ title: 'Statistiques', expression: this._menuText(this.stats.length ? ['1-Var Stats', '2-Var Stats', 'Variables statistiques'] : ['1-Var Stats', '2-Var Stats']), result: 'enter · sélectionner' }),
      'stats-settings': () => this._renderStatsSettings(),
      'stats-results': () => ({ title: 'Résultats statistiques', expression: this._menuText(this.stats.map(([name, value]) => `${name} = ${this._number(value)}`)), result: 'enter · utiliser la valeur' }),
      'prediction': () => ({ title: 'Prédiction linéaire', expression: `${this.stats[this.selection][0]} pour ${input || '▯'}`, result: 'enter · calculer' }),
      'table-expression': () => ({ title: 'Table de valeurs', expression: `y = ${input || '▯'}`, result: 'enter · paramètres' }),
      'table-settings': () => this._renderTableSettings(input),
      'table-values': () => this._renderTableValues(input),
    };
    const view = views[this.view]();
    if (this.editor?.menuState) {
      const menu = this.editor.menuState;
      view.title = menu.title;
      view.expression = this._menuText(menu.items.map(item => item.label), menu.selected);
      view.result = 'enter · sélectionner';
    }
    if (this.error) {
      view.result = this.error;
      view.error = true;
    }
    return view;
  }

  _renderCells(input) {
    const columns = this.lists.map((_, column) => {
      try {
        const list = this._readList(column);
        return this._number(list[this.row]);
      } catch {
        return 'Err';
      }
    });
    return {
      title: `Listes · ligne ${this.row + 1}`,
      expression: columns.map((value, column) => `${column === this.column ? '› ' : '  '}L${column + 1}   ${value}`).join('\n'),
      result: input || 'data · menu  /  enter · valider',
    };
  }

  _renderStatsSettings() {
    const listNames = this.statsLists.map(index => index < 0 ? '1' : `L${index + 1}`);
    return {
      title: `${this.statsMode}-Var Stats`,
      expression: this._menuText([`X   ${listNames[0]}`, `${this.statsMode === 1 ? 'Fréquence' : 'Y'}   ${listNames[1]}`]),
      result: this.selection === 0 ? '← → · choisir une liste' : 'enter · calculer',
    };
  }

  _renderTableSettings(input) {
    const start = this.selection === 0 && input ? input : this._number(this.table.start);
    const step = this.selection === 1 && input ? input : this._number(this.table.step);
    return {
      title: 'Paramètres de la table',
      expression: this._menuText([`Départ   ${start}`, `Pas   ${step}`, this.table.manual ? 'X saisi' : 'X automatique']),
      result: this.selection === 2 ? '← → · mode  /  enter · afficher' : 'enter · suivant',
    };
  }

  _renderTableValues(input) {
    const first = this.table.manual ? Math.max(0, this.tableIndex - 1) : this.tableIndex;
    const lines = [];
    for (let index = first; index < first + 3; index++) {
      if (this.table.manual && index > this.manualInputs.length) break;
      const x = this.table.manual ? this.manualInputs[index] : this.table.start + index * this.table.step;
      let y;
      if (Number.isFinite(x)) {
        try {
          y = this.evaluate(this.table.tokens, x);
        } catch {
          y = 'Err';
        }
      }
      lines.push(`${index === this.tableIndex ? '› ' : '  '}${this._number(x)}   →   ${y === 'Err' ? y : this._number(y)}`);
    }
    return {
      title: 'Table · X → Y',
      expression: lines.join('\n'),
      result: this.table.manual ? (input ? `X = ${input}` : 'Saisir X · enter') : `y = ${this.formatTokens(this.table.tokens)}`,
    };
  }
}
