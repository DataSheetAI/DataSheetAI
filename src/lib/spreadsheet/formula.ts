import { parseA1, type RangeRef } from "./address";
import type { SheetModel, WorkbookModel } from "./types";
import { cellKey } from "./types";

export type EvalContext = {
  workbook: WorkbookModel;
  sheet: SheetModel;
  /** Cell hosting the formula (0-based). */
  selfR: number;
  selfC: number;
  visiting: Set<string>;
};

function refVisitKey(sheetId: string, r: number, c: number): string {
  return `${sheetId}:${r},${c}`;
}

function resolveSheet(ctx: EvalContext, name?: string): SheetModel {
  if (!name) return ctx.sheet;
  const sh = ctx.workbook.sheets.find(
    (s) => s.name.toLowerCase() === name.toLowerCase()
  );
  if (!sh) throw new Error(`#REF!`);
  return sh;
}

function getCellModel(sh: SheetModel, r: number, c: number) {
  const anchor = sh.cells[cellKey(r, c)]?.mergeAnchor;
  const rr = anchor ? anchor.r : r;
  const cc = anchor ? anchor.c : c;
  return sh.cells[cellKey(rr, cc)];
}

function cellRaw(ctx: EvalContext, sh: SheetModel, r: number, c: number): string {
  const m = getCellModel(sh, r, c);
  return m?.raw ?? "";
}

export function evaluateCell(
              ctx: EvalContext,
  sh: SheetModel,
  r: number,
  c: number
): number | string | boolean {
  const vk = refVisitKey(sh.id, r, c);
  if (ctx.visiting.has(vk)) throw new Error("#CIRC!");
  ctx.visiting.add(vk);
  try {
    const raw = cellRaw(ctx, sh, r, c);
    if (!raw) return "";
    if (raw.startsWith("=")) {
      return evaluateExpression(ctx, sh, raw.slice(1).trim());
    }
    const n = Number.parseFloat(raw);
    if (raw !== "" && Number.isFinite(n) && /^[-+]?\d*(\.\d+)?([eE][-+]?\d+)?$/.test(raw.trim())) {
      return n;
    }
    return raw;
  } finally {
    ctx.visiting.delete(vk);
  }
}

function toNumber(v: number | string | boolean): number {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  const n = Number.parseFloat(String(v).replace(/[$,]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function assertRange(ref: RangeRef): RangeRef {
  if (ref.r1 < ref.r0 || ref.c1 < ref.c0) throw new Error("#REF!");
  return ref;
}

function iterateRange(
  ref: RangeRef,
  fn: (r: number, c: number) => void
): void {
  const r = assertRange(ref);
  for (let rr = r.r0; rr <= r.r1; rr++) {
    for (let cc = r.c0; cc <= r.c1; cc++) {
      fn(rr, cc);
    }
  }
}

type Arg = number | string | boolean | RangeRef;

class Parser {
  private i = 0;
  constructor(
    private readonly s: string,
    private readonly ctx: EvalContext,
    private readonly defaultSheet: SheetModel
  ) {}

  private peek() {
    return this.s[this.i] ?? "";
  }
  private eat() {
    return this.s[this.i++] ?? "";
  }
  private skipSpace() {
    while (/\s/.test(this.peek())) this.i++;
  }
  private matchLiteral(lit: string) {
    this.skipSpace();
    if (!this.s.startsWith(lit, this.i)) return false;
    this.i += lit.length;
    return true;
  }

  parseExpression(): number | string | boolean {
    this.skipSpace();
    return this.parseCompare();
  }

  ensureDone(): void {
    this.skipSpace();
    if (this.peek()) throw new Error("#EXTRA");
  }

  private parseCompare(): number | string | boolean {
    let left = this.parseConcat();
    for (;;) {
      this.skipSpace();
      const op =
        this.matchLiteral(">=") || this.matchLiteral("<=") || this.matchLiteral("<>")
          ? this.s[this.i - 2] + this.s[this.i - 1]
          : this.peek() === "=" || this.peek() === "<" || this.peek() === ">"
            ? this.eat()
            : "";
      if (!op) break;
      const right = this.parseConcat();
      const ln = toNumber(left);
      const rn = toNumber(right);
      if (op === "=") left = ln === rn;
      else if (op === "<>") left = ln !== rn;
      else if (op === "<") left = ln < rn;
      else if (op === ">") left = ln > rn;
      else if (op === "<=") left = ln <= rn;
      else if (op === ">=") left = ln >= rn;
    }
    return left;
  }

  private parseConcat(): number | string | boolean {
    let v: number | string | boolean = this.parseAdd();
    while (this.matchLiteral("&")) {
      const r = this.parseAdd();
      v = String(v) + String(r);
    }
    return v;
  }

  private parseAdd(): number | string | boolean {
    let v = this.parseMul();
    for (;;) {
      this.skipSpace();
      const ch = this.peek();
      if (ch !== "+" && ch !== "-") break;
      this.eat();
      const r = this.parseMul();
      v = ch === "+" ? toNumber(v) + toNumber(r) : toNumber(v) - toNumber(r);
    }
    return v;
  }

  private parseMul(): number | string | boolean {
    let v = this.parsePow();
    for (;;) {
      this.skipSpace();
      const ch = this.peek();
      if (ch !== "*" && ch !== "/") break;
      this.eat();
      const r = this.parsePow();
      v = ch === "*" ? toNumber(v) * toNumber(r) : toNumber(v) / toNumber(r);
    }
    return v;
  }

  private parsePow(): number | string | boolean {
    let v = this.parseUnary();
    while (this.matchLiteral("^")) {
      const r = this.parseUnary();
      v = Math.pow(toNumber(v), toNumber(r));
    }
    return v;
  }

  private parseUnary(): number | string | boolean {
    this.skipSpace();
    if (this.peek() === "+" || this.peek() === "-") {
      const sign = this.eat();
      const v = this.parseUnary();
      return sign === "-" ? -toNumber(v) : toNumber(v);
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number | string | boolean {
    this.skipSpace();
    const ch = this.peek();
    if (ch === "(") {
      this.eat();
      const e = this.parseExpression();
      this.skipSpace();
      if (this.peek() !== ")") throw new Error("#MISSING)");
      this.eat();
      return e;
    }
    if (ch === '"' || ch === "'") {
      const q = this.eat();
      let out = "";
      while (this.peek() && this.peek() !== q) {
        out += this.eat();
      }
      if (this.peek() !== q) throw new Error("#STRING");
      this.eat();
      return out;
    }
    if (/[\d.]/.test(ch)) return this.readNumber();

    const mark = this.i;
    const letters = this.readLetters();
    if (letters) {
      const up = letters.toUpperCase();
      if (up === "TRUE") return true;
      if (up === "FALSE") return false;
      if (this.peek() === "(") {
        return this.callFunction(up);
      }
      this.i = mark;
    }

    const refTok = this.readRefToken();
    if (!refTok) throw new Error("#REF!");
    this.skipSpace();
    if (this.peek() === ":") {
      this.eat();
      const b = this.readRefToken();
      if (!b) throw new Error("#REF!");
      throw new Error("#VALUE!");
    }
    const sh = resolveSheet(this.ctx, refTok.sheet);
    return evaluateCell(this.ctx, sh, refTok.r, refTok.c);
  }

  private readNumber(): number {
    const start = this.i;
    while (/[\d.eE+-]/.test(this.peek())) this.i++;
    const chunk = this.s.slice(start, this.i);
    const n = Number.parseFloat(chunk);
    if (!Number.isFinite(n)) throw new Error("#NUM!");
    return n;
  }

  private readLetters(): string {
    const start = this.i;
    while (/[A-Za-z_]/.test(this.peek())) this.i++;
    return this.s.slice(start, this.i);
  }

  private readRefToken():
    | { sheet?: string; r: number; c: number }
    | null {
    this.skipSpace();
    const start = this.i;
    let sheet: string | undefined;
    const bang = this.s.indexOf("!", this.i);
    const paren = this.s.indexOf("(", this.i);
    if (bang >= 0 && (paren < 0 || bang < paren)) {
      sheet = this.s.slice(this.i, bang).replace(/^'|'$/g, "");
      this.i = bang + 1;
    }
    const colStart = this.i;
    while (this.peek() === "$") this.eat();
    while (/[A-Za-z]/.test(this.peek())) this.i++;
    const col = this.s.slice(colStart, this.i).replace(/\$/g, "");
    const rowStart = this.i;
    while (this.peek() === "$") this.eat();
    while (/\d/.test(this.peek())) this.i++;
    const rowStr = this.s.slice(rowStart, this.i);
    if (!col || !rowStr) {
      this.i = start;
      return null;
    }
    const rc = parseA1(`${col}${rowStr}`);
    if (!rc) {
      this.i = start;
      return null;
    }
    return { sheet, r: rc.r, c: rc.c };
  }

  private parseArgList(): Arg[] {
    this.skipSpace();
    if (this.peek() !== "(") throw new Error("#MISSING(");
    this.eat();
    const args: Arg[] = [];
    for (;;) {
      this.skipSpace();
      if (this.peek() === ")") break;
      args.push(this.parseArg());
      this.skipSpace();
      if (this.peek() === ")") break;
      if (this.peek() !== ",") throw new Error("#MISSING,");
      this.eat();
    }
    if (this.peek() !== ")") throw new Error("#MISSING)");
    this.eat();
    return args;
  }

  private parseArg(): Arg {
    this.skipSpace();
    const start = this.i;
    const refA = this.readRefToken();
    if (refA) {
      this.skipSpace();
      if (this.peek() === ":") {
        this.eat();
        const refB = this.readRefToken();
        if (!refB) {
          this.i = start;
          return this.parseExpression();
        }
        return {
          sheet: refA.sheet ?? refB.sheet,
          r0: Math.min(refA.r, refB.r),
          c0: Math.min(refA.c, refB.c),
          r1: Math.max(refA.r, refB.r),
          c1: Math.max(refA.c, refB.c),
        };
      }
      const nx = this.peek();
      if (nx === ")" || nx === "," || nx === "" || /\s/.test(nx)) {
        this.skipSpace();
        const sh = resolveSheet(this.ctx, refA.sheet);
        return evaluateCell(this.ctx, sh, refA.r, refA.c);
      }
    }
    this.i = start;
    return this.parseExpression();
  }

  private callFunction(name: string): number | string | boolean {
    this.skipSpace();
    const args = this.parseArgList();
    const n = name.toUpperCase();

    if (n === "ROW") {
      if (args.length === 0) return this.ctx.selfR + 1;
      const a0 = args[0];
      if (isRange(a0)) return a0.r0 + 1;
      throw new Error("#VALUE!");
    }
    if (n === "COLUMN") {
      if (args.length === 0) return this.ctx.selfC + 1;
      const a0 = args[0];
      if (isRange(a0)) return a0.c0 + 1;
      throw new Error("#VALUE!");
    }

    if (n === "SUM" || n === "AVERAGE" || n === "MIN" || n === "MAX") {
      const nums: number[] = [];
      for (const a of args) {
        if (isRange(a)) {
          const sh = resolveSheet(this.ctx, a.sheet);
          iterateRange(a, (r, c) => {
            try {
              const v = evaluateCell(this.ctx, sh, r, c);
              if (typeof v === "number") nums.push(v);
              else if (typeof v === "boolean") nums.push(v ? 1 : 0);
              else {
                const x = Number.parseFloat(String(v));
                if (Number.isFinite(x)) nums.push(x);
              }
            } catch {
              /* skip errors in range */
            }
          });
        } else nums.push(toNumber(a as number | string | boolean));
      }
      if (nums.length === 0) return n === "MIN" || n === "MAX" ? 0 : 0;
      if (n === "SUM") return nums.reduce((s, x) => s + x, 0);
      if (n === "AVERAGE") return nums.reduce((s, x) => s + x, 0) / nums.length;
      if (n === "MIN") return Math.min(...nums);
      return Math.max(...nums);
    }

    if (n === "COUNT") {
      let c = 0;
      for (const a of args) {
        if (!isRange(a)) {
          if (typeof a === "number") c++;
          continue;
        }
        const sh = resolveSheet(this.ctx, a.sheet);
        iterateRange(a, (r, cc) => {
          try {
            const v = evaluateCell(this.ctx, sh, r, cc);
            if (typeof v === "number") c++;
          } catch {
            /* */
          }
        });
      }
      return c;
    }

    if (n === "COUNTA") {
      let c = 0;
      for (const a of args) {
        if (!isRange(a)) {
          if (String(a).trim() !== "") c++;
          continue;
        }
        const sh = resolveSheet(this.ctx, a.sheet);
        iterateRange(a, (r, cc) => {
          try {
            const v = evaluateCell(this.ctx, sh, r, cc);
            if (v !== "" && v !== null && v !== undefined) c++;
          } catch {
            /* */
          }
        });
      }
      return c;
    }

    if (n === "IF") {
      if (args.length < 2) throw new Error("#ARGS");
      const cond = args[0];
      const ok =
        typeof cond === "boolean"
          ? cond
          : toNumber(cond as number | string | boolean) !== 0;
      return ok ? (args[1] as number | string | boolean) : (args[2] as number | string | boolean) ?? "";
    }

    if (n === "AND" || n === "OR") {
      const bs = args.map((a) =>
        typeof a === "boolean" ? a : toNumber(a as number | string | boolean) !== 0
      );
      if (n === "AND") return bs.every(Boolean);
      return bs.some(Boolean);
    }

    if (n === "NOT") {
      if (!args[0]) throw new Error("#ARGS");
      const v = args[0];
      return !(typeof v === "boolean" ? v : toNumber(v as number | string | boolean) !== 0);
    }

    if (n === "ROUND") {
      const x = toNumber(args[0] as number | string | boolean);
      const d = Math.floor(toNumber((args[1] as number | string | boolean) ?? 0));
      const p = 10 ** d;
      return Math.round(x * p) / p;
    }

    if (n === "ABS") return Math.abs(toNumber(args[0] as number | string | boolean));
    if (n === "SQRT") {
      const x = toNumber(args[0] as number | string | boolean);
      if (x < 0) throw new Error("#NUM!");
      return Math.sqrt(x);
    }

    if (n === "LEN") return String(args[0] ?? "").length;
    if (n === "UPPER") return String(args[0] ?? "").toUpperCase();
    if (n === "LOWER") return String(args[0] ?? "").toLowerCase();
    if (n === "TRIM") return String(args[0] ?? "").trim();

    if (n === "LEFT") {
      const s = String(args[0] ?? "");
      const k = Math.max(0, Math.floor(toNumber(args[1] as number | string | boolean)));
      return s.slice(0, k);
    }
    if (n === "RIGHT") {
      const s = String(args[0] ?? "");
      const k = Math.max(0, Math.floor(toNumber(args[1] as number | string | boolean)));
      return s.slice(-k);
    }
    if (n === "MID") {
      const s = String(args[0] ?? "");
      const start = Math.max(1, Math.floor(toNumber(args[1] as number | string | boolean)));
      const len = Math.max(0, Math.floor(toNumber(args[2] as number | string | boolean)));
      return s.slice(start - 1, start - 1 + len);
    }

    if (n === "CONCATENATE" || n === "CONCAT") {
      return args.map((a) => String(a ?? "")).join("");
    }

    if (n === "TODAY") {
      const t = new Date();
      t.setHours(0, 0, 0, 0);
      return dateToSerial(t);
    }
    if (n === "NOW") {
      return dateToSerial(new Date());
    }

    throw new Error("#NAME?");
  }
}

function isRange(x: Arg): x is RangeRef {
  return (
    typeof x === "object" &&
    x !== null &&
    "r0" in x &&
    "c0" in x &&
    "r1" in x &&
    "c1" in x
  );
}

function dateToSerial(d: Date): number {
  const utc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return utc / 86400000 + 25569 + (d.getHours() + d.getMinutes() / 60) / 24;
}

function evaluateExpression(
  ctx: EvalContext,
  sh: SheetModel,
  expr: string
): number | string | boolean {
  try {
    const p = new Parser(expr, ctx, sh);
    const out = p.parseExpression();
    p.ensureDone();
    return out;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.startsWith("#")) return msg;
    return "#ERROR!";
  }
}

/** Strip leading = if present; used by UI formula bar. */
export function evaluateFormulaOnSheet(
  workbook: WorkbookModel,
  sheet: SheetModel,
  selfR: number,
  selfC: number,
  raw: string
): number | string | boolean {
  const e = raw.trim();
  if (!e.startsWith("=")) return e;
  const ctx: EvalContext = {
    workbook,
    sheet,
    selfR,
    selfC,
    visiting: new Set(),
  };
  const inner = e.slice(1).trim();
  try {
    const p = new Parser(inner, ctx, sheet);
    const out = p.parseExpression();
    p.ensureDone();
    return out;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.startsWith("#")) return msg;
    return "#ERROR!";
  }
}
