// A module-resolution hook that serves ./fake-vscode.ts for the specifier
// `vscode`. Registered by tests with `module.register`; loading this module
// has no side effects.

import type { ResolveHook } from "node:module";

export const resolve: ResolveHook = (specifier, context, nextResolve) => {
  if (specifier === "vscode") {
    return {
      url: new URL("./fake-vscode.ts", import.meta.url).href,
      shortCircuit: true,
    };
  }
  return nextResolve(specifier, context);
};
