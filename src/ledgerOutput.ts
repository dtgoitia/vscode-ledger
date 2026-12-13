// Reading ledger's error output (F-0003).

/** One error ledger reported: the file and 1-based line it names, and its message. */
export interface LedgerError {
  file: string;
  line: number;
  message: string;
}

const PARSING_FILE = /^While parsing file "(.*)", line (\d+):$/;
const ERROR = /^Error: (.*)$/;

/**
 * The errors in ledger's error output (stderr), in order, or `undefined` when
 * it can't be read: an error without a location, or output with no error.
 *
 * Each error is a block of lines ending in `Error: <message>`. Its location is
 * the block's last `While parsing file "<file>", line <n>:` line (the
 * innermost one). Its message is the `Error:` text followed by the block's
 * explanatory lines; quoted source (`> …`), other `While …` lines and
 * `In file included from …` lines are left out.
 */
export function parseLedgerErrors(stderr: string): LedgerError[] | undefined {
  const errors: LedgerError[] = [];
  let location: { file: string; line: number } | undefined;
  let details: string[] = [];
  let pending = false;

  for (const raw of stderr.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") continue;
    pending = true;

    const parsing = PARSING_FILE.exec(line);
    if (parsing) {
      location = { file: parsing[1]!, line: Number(parsing[2]) };
      continue;
    }
    const error = ERROR.exec(line);
    if (error) {
      if (location === undefined) return undefined;
      errors.push({ ...location, message: [error[1]!, ...details].join("\n") });
      location = undefined;
      details = [];
      pending = false;
      continue;
    }
    if (
      line.startsWith(">") ||
      line.startsWith("While ") ||
      line.startsWith("In file included from ")
    ) {
      continue;
    }
    details.push(line);
  }

  return pending ? undefined : errors;
}
