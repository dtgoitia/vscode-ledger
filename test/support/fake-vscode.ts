// A fake of the parts of the `vscode` API the extension uses, served for the
// specifier `vscode` by ./vscode-hook.ts. `node --test` runs every .ts file
// under test/, so loading this module has no side effects.

export interface FakeUri {
  scheme: string;
  fsPath: string;
  toString(): string;
}

export interface FakeDocument {
  uri: FakeUri;
  languageId: string;
}

type Listener<T> = (value: T) => unknown;

export class Disposable {
  readonly #dispose: () => void;
  constructor(dispose: () => void) {
    this.#dispose = dispose;
  }
  dispose(): void {
    this.#dispose();
  }
}

export const DiagnosticSeverity = {
  Error: 0,
  Warning: 1,
  Information: 2,
  Hint: 3,
} as const;

export class Position {
  readonly line: number;
  readonly character: number;
  constructor(line: number, character: number) {
    this.line = line;
    this.character = character;
  }
}

export class Range {
  readonly start: Position;
  readonly end: Position;
  constructor(
    startLine: number,
    startCharacter: number,
    endLine: number,
    endCharacter: number,
  ) {
    this.start = new Position(startLine, startCharacter);
    this.end = new Position(endLine, endCharacter);
  }
}

export class Diagnostic {
  range: Range;
  message: string;
  severity: number;
  source?: string;
  constructor(range: Range, message: string, severity: number) {
    this.range = range;
    this.message = message;
    this.severity = severity;
  }
}

export const Uri = {
  file(fsPath: string): FakeUri {
    return { scheme: "file", fsPath, toString: () => `file://${fsPath}` };
  },
};

export class FakeDiagnosticCollection {
  readonly name: string;
  readonly entries = new Map<string, Diagnostic[]>();
  disposed = false;
  constructor(name: string) {
    this.name = name;
  }
  set(uri: FakeUri, diagnostics: Diagnostic[] | undefined): void {
    if (diagnostics === undefined || diagnostics.length === 0) {
      this.entries.delete(uri.fsPath);
    } else {
      this.entries.set(uri.fsPath, diagnostics);
    }
  }
  get(uri: FakeUri): Diagnostic[] | undefined {
    return this.entries.get(uri.fsPath);
  }
  delete(uri: FakeUri): void {
    this.entries.delete(uri.fsPath);
  }
  clear(): void {
    this.entries.clear();
  }
  dispose(): void {
    this.disposed = true;
  }
}

/** The fake's state, for tests to drive and inspect. */
export const fake = {
  collections: [] as FakeDiagnosticCollection[],
  configuration: new Map<string, unknown>(),
  errorMessages: [] as string[],
  saveListeners: [] as Listener<FakeDocument>[],
  openListeners: [] as Listener<FakeDocument>[],
  changeListeners: [] as Listener<{ document: FakeDocument }>[],
  reset(): void {
    this.collections.length = 0;
    this.configuration.clear();
    this.errorMessages.length = 0;
    this.saveListeners.length = 0;
    this.openListeners.length = 0;
    this.changeListeners.length = 0;
  },
  document(fsPath: string, languageId: string, scheme = "file"): FakeDocument {
    return { uri: { ...Uri.file(fsPath), scheme }, languageId };
  },
  save(document: FakeDocument): void {
    for (const listener of [...this.saveListeners]) listener(document);
  },
  open(document: FakeDocument): void {
    for (const listener of [...this.openListeners]) listener(document);
  },
  change(document: FakeDocument): void {
    for (const listener of [...this.changeListeners]) listener({ document });
  },
};

function subscribe<T>(listeners: Listener<T>[], listener: Listener<T>) {
  listeners.push(listener);
  return new Disposable(() => {
    const index = listeners.indexOf(listener);
    if (index >= 0) listeners.splice(index, 1);
  });
}

export const languages = {
  createDiagnosticCollection(name: string): FakeDiagnosticCollection {
    const collection = new FakeDiagnosticCollection(name);
    fake.collections.push(collection);
    return collection;
  },
};

export const workspace = {
  getConfiguration(section: string) {
    return {
      get<T>(key: string, defaultValue?: T): T | undefined {
        const value = fake.configuration.get(`${section}.${key}`);
        return value === undefined ? defaultValue : (value as T);
      },
    };
  },
  onDidSaveTextDocument: (listener: Listener<FakeDocument>) =>
    subscribe(fake.saveListeners, listener),
  onDidOpenTextDocument: (listener: Listener<FakeDocument>) =>
    subscribe(fake.openListeners, listener),
  onDidChangeTextDocument: (listener: Listener<{ document: FakeDocument }>) =>
    subscribe(fake.changeListeners, listener),
  textDocuments: [] as FakeDocument[],
};

export const window = {
  showErrorMessage(message: string): Promise<undefined> {
    fake.errorMessages.push(message);
    return Promise.resolve(undefined);
  },
};
