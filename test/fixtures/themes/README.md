# VS Code default themes

The theme files here are VS Code's default colour themes, used by the F-0005-3 tests to check which colours a payee gets in Dark Modern and Light Modern. Dark Modern includes Dark+, which includes Dark (Visual Studio); Light Modern, Light+ and Light (Visual Studio) form the same chain.

They are copied unchanged from VS Code 1.151.0:
<https://github.com/microsoft/vscode/tree/1.151.0/extensions/theme-defaults/themes>

They are JSON with comments and trailing commas, as VS Code ships them, so the `check-json` and `prettier` hooks skip this directory (`flake.nix`).

## Licence

```text
MIT License

Copyright (c) 2015 - present Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
