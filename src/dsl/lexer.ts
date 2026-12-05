import type { DslDiagnostic } from './types';

export type TokenKind =
  | 'ident'
  | 'number'
  | 'string'
  | 'lbrace'
  | 'rbrace'
  | 'lparen'
  | 'rparen'
  | 'lbracket'
  | 'rbracket'
  | 'comma'
  | 'dot'
  | 'dotdot'
  | 'colon'
  | 'eq'
  | 'eqeq'
  | 'neq'
  | 'lt'
  | 'lte'
  | 'gt'
  | 'gte'
  | 'plus'
  | 'minus'
  | 'star'
  | 'slash'
  | 'arrow'
  | 'biarrow'
  | 'newline'
  | 'eof';

export interface Token {
  kind: TokenKind;
  text: string;
  /** Numeric value in base units (metres for lengths, raw number otherwise). */
  value?: number;
  /** Optional suffix parsed on a numeric literal: 'm' | 'm2' | 'cm' | 'mm' | '%' | 'deg'. */
  unit?: 'm' | 'm2' | 'cm' | 'mm' | '%' | 'deg';
  line: number;
  column: number;
}

const isIdentStart = (ch: string) => /[A-Za-z_]/.test(ch);
const isIdentCont = (ch: string) => /[A-Za-z0-9_]/.test(ch);
const isDigit = (ch: string) => ch >= '0' && ch <= '9';

export function tokenize(source: string): { tokens: Token[]; diagnostics: DslDiagnostic[] } {
  const tokens: Token[] = [];
  const diagnostics: DslDiagnostic[] = [];
  let i = 0;
  let line = 1;
  let col = 1;
  const n = source.length;

  const advance = () => {
    const ch = source[i++];
    if (ch === '\n') {
      line++;
      col = 1;
    } else {
      col++;
    }
    return ch;
  };

  while (i < n) {
    const ch = source[i];

    // Whitespace (non-newline)
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      advance();
      continue;
    }

    // Newline (statement separator)
    if (ch === '\n') {
      const l = line;
      const c = col;
      advance();
      if (tokens.length && tokens[tokens.length - 1].kind !== 'newline') {
        tokens.push({ kind: 'newline', text: '\n', line: l, column: c });
      }
      continue;
    }

    // Semicolon acts as statement separator
    if (ch === ';') {
      const l = line;
      const c = col;
      advance();
      if (tokens.length && tokens[tokens.length - 1].kind !== 'newline') {
        tokens.push({ kind: 'newline', text: ';', line: l, column: c });
      }
      continue;
    }

    // Comments: # ... or // ...
    if (ch === '#' || (ch === '/' && source[i + 1] === '/')) {
      while (i < n && source[i] !== '\n') advance();
      continue;
    }

    const startLine = line;
    const startCol = col;

    // Strings
    if (ch === '"') {
      advance();
      let str = '';
      let closed = false;
      while (i < n) {
        const c = source[i];
        if (c === '"') {
          advance();
          closed = true;
          break;
        }
        if (c === '\\' && i + 1 < n) {
          advance();
          const esc = advance();
          if (esc === 'n') str += '\n';
          else if (esc === 't') str += '\t';
          else str += esc;
          continue;
        }
        if (c === '\n') break;
        str += advance();
      }
      if (!closed) {
        diagnostics.push({
          severity: 'error',
          code: 'E_UNTERMINATED_STRING',
          message: 'Unterminated string literal.',
          line: startLine,
          column: startCol,
        });
      }
      tokens.push({ kind: 'string', text: str, line: startLine, column: startCol });
      continue;
    }

    // Numbers (with optional unit suffix: m, cm, mm, %, deg)
    if (isDigit(ch) || (ch === '.' && i + 1 < n && isDigit(source[i + 1]))) {
      let raw = '';
      let seenDot = false;
      while (i < n) {
        const c = source[i];
        if (isDigit(c)) {
          raw += advance();
        } else if (c === '.' && !seenDot && source[i + 1] !== '.') {
          seenDot = true;
          raw += advance();
        } else {
          break;
        }
      }
      let num = Number(raw);
      let unit: Token['unit'];
      // Check suffix immediately attached to the number
      if (source[i] === '%') {
        advance();
        unit = '%';
      } else if (source.startsWith('mm', i) && !isIdentCont(source[i + 2] ?? '')) {
        advance();
        advance();
        unit = 'mm';
        num /= 1000;
      } else if (source.startsWith('cm', i) && !isIdentCont(source[i + 2] ?? '')) {
        advance();
        advance();
        unit = 'cm';
        num /= 100;
      } else if (source.startsWith('deg', i) && !isIdentCont(source[i + 3] ?? '')) {
        advance();
        advance();
        advance();
        unit = 'deg';
      } else if (source.startsWith('m2', i) && !isIdentCont(source[i + 2] ?? '')) {
        advance();
        advance();
        unit = 'm2';
      } else if (source[i] === 'm' && !isIdentCont(source[i + 1] ?? '')) {
        advance();
        unit = 'm';
      }
      tokens.push({ kind: 'number', text: raw + (unit ?? ''), value: num, unit, line: startLine, column: startCol });
      if ((source[i] === 'x' || source[i] === 'X') && isDigit(source[i + 1] ?? '')) {
        const xl = line;
        const xc = col;
        advance();
        tokens.push({ kind: 'ident', text: 'x', line: xl, column: xc });
      }
      continue;
    }

    // Identifiers (support kebab-case like right-of, separated-by when `-` is followed by a letter)
    if (isIdentStart(ch)) {
      let ident = '';
      while (i < n) {
        const c = source[i];
        if (isIdentCont(c)) {
          ident += advance();
        } else if (c === '-' && i + 1 < n && isIdentStart(source[i + 1])) {
          ident += advance();
        } else {
          break;
        }
      }
      tokens.push({ kind: 'ident', text: ident, line: startLine, column: startCol });
      continue;
    }

    // Multi-char operators
    if (ch === '<' && source[i + 1] === '-' && source[i + 2] === '>') {
      advance();
      advance();
      advance();
      tokens.push({ kind: 'biarrow', text: '<->', line: startLine, column: startCol });
      continue;
    }
    if (ch === '-' && source[i + 1] === '>') {
      advance();
      advance();
      tokens.push({ kind: 'arrow', text: '->', line: startLine, column: startCol });
      continue;
    }
    if (ch === '.' && source[i + 1] === '.') {
      advance();
      advance();
      tokens.push({ kind: 'dotdot', text: '..', line: startLine, column: startCol });
      continue;
    }
    if (ch === '=' && source[i + 1] === '=') {
      advance();
      advance();
      tokens.push({ kind: 'eqeq', text: '==', line: startLine, column: startCol });
      continue;
    }
    if (ch === '!' && source[i + 1] === '=') {
      advance();
      advance();
      tokens.push({ kind: 'neq', text: '!=', line: startLine, column: startCol });
      continue;
    }
    if (ch === '<' && source[i + 1] === '=') {
      advance();
      advance();
      tokens.push({ kind: 'lte', text: '<=', line: startLine, column: startCol });
      continue;
    }
    if (ch === '>' && source[i + 1] === '=') {
      advance();
      advance();
      tokens.push({ kind: 'gte', text: '>=', line: startLine, column: startCol });
      continue;
    }

    // Single-char punctuation
    const single: Record<string, TokenKind> = {
      '{': 'lbrace',
      '}': 'rbrace',
      '(': 'lparen',
      ')': 'rparen',
      '[': 'lbracket',
      ']': 'rbracket',
      ',': 'comma',
      '.': 'dot',
      ':': 'colon',
      '=': 'eq',
      '<': 'lt',
      '>': 'gt',
      '+': 'plus',
      '-': 'minus',
      '*': 'star',
      '/': 'slash',
    };
    const kind = single[ch];
    if (kind) {
      advance();
      tokens.push({ kind, text: ch, line: startLine, column: startCol });
      continue;
    }

    diagnostics.push({
      severity: 'error',
      code: 'E_UNEXPECTED_CHAR',
      message: `Unexpected character '${ch}'.`,
      line: startLine,
      column: startCol,
    });
    advance();
  }

  tokens.push({ kind: 'eof', text: '', line, column: col });
  return { tokens, diagnostics };
}
