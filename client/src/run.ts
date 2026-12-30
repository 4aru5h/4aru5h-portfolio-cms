/** Runs a program in bolt-lang, with two words added to the language for this page: strike(n) and wait(ms). */
import { Interpreter } from './bolt/interpreter';
import { Lexer } from './bolt/lexer';
import { Parser } from './bolt/parser';
import { NONE_VAL, type BoltValue } from './bolt/value';
import { RuntimeError } from './bolt/error';

export interface Run {
  stop(): void;
  done: Promise<string | null>;
}
const number = (name: string, v: BoltValue | undefined, line: number, col: number) => {
  if (!v || (v.type !== 'int' && v.type !== 'float')) throw new RuntimeError(`${name}() needs a number`, line, col);
  return v.value;
};
export function run(source: string, on: { strike(n: number): void; emit(line: string): void }, limit: number): Run {
  let stopped = false;
  const done = (async () => {
    try {
      const program = new Parser(new Lexer(source).tokenize()).parse();
      const it = new Interpreter();
      it.maxSteps = limit;
      it.emitCallback = on.emit;
      const halt = () => { if (stopped) throw new Error('Stopped'); };
      it.globals.define('strike', { type: 'builtin', name: 'strike', fn: (args, l, c) => { halt(); on.strike(number('strike', args[0], l, c)); return NONE_VAL; } }, 0, 0);
      it.globals.define('wait', { type: 'builtin', name: 'wait', fn: async (args, l, c) => {
        const ms = Math.min(1000, Math.max(0, number('wait', args[0], l, c)));
        await new Promise((r) => setTimeout(r, ms));
        halt();
        return NONE_VAL;
      } }, 0, 0);
      await it.interpret(program);
      return null;
    } catch (e) {
      return stopped ? null : (e as Error).message;
    }
  })();
  return { stop: () => { stopped = true; }, done };
}
