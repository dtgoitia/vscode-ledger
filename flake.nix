{
  description = "vscode-ledger - VSCode extension for Ledger journals";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
    git-hooks-nix.url = "github:cachix/git-hooks.nix";
  };

  outputs = {
    self,
    nixpkgs,
    flake-utils,
    git-hooks-nix,
  }:
    flake-utils.lib.eachDefaultSystem (
      system: let
        pkgs = nixpkgs.legacyPackages.${system};

        # VSCode's extension host currently runs on Node 22; develop against the same major.
        nodejs = pkgs.nodejs_22;

        # node_modules built from package-lock.json (ADR-0001), so the type
        # check needs no working-tree node_modules and no network.
        nodeModules = pkgs.importNpmLock.buildNodeModules {
          inherit nodejs;
          npmRoot = pkgs.lib.fileset.toSource {
            root = ./.;
            fileset = pkgs.lib.fileset.unions [./package.json ./package-lock.json];
          };
        };

        # Type-checks the project in the current directory with the locked
        # TypeScript and type packages.
        #
        # --typeRoots only covers @types/* packages. With nodenext resolution,
        # a package that ships its own types is only found
        # in a node_modules directory above the importing file. Where the
        # directory has none (the `nix flake check` sandbox), link the
        # Nix-built one in for the duration of the check (T-0003).
        typecheck = pkgs.writeShellApplication {
          name = "typecheck";
          runtimeInputs = [nodejs];
          text = ''
            if [ ! -e node_modules ] && [ ! -L node_modules ]; then
              ln -s ${nodeModules}/node_modules node_modules
              trap 'rm -f node_modules' EXIT
            fi
            status=0
            ${nodeModules}/node_modules/.bin/tsc -p tsconfig.json \
              --typeRoots ${nodeModules}/node_modules/@types "$@" || status=$?
            exit "$status"
          '';
        };

        # VS Code's default themes, vendored unchanged as test fixtures (F-0005).
        # They are JSON with comments and trailing commas, as VS Code ships
        # them, so the JSON check and the formatter leave them alone.
        vendoredThemes = "^test/fixtures/themes/";

        # Every hook below is Nix-provided, so they stay hermetic and also run
        # inside the `nix flake check` sandbox (no node_modules needed).
        pre-commit-check = git-hooks-nix.lib.${system}.run {
          src = ./.;
          hooks = {
            alejandra.enable = true;

            markdownlint = {
              enable = true;
              settings.configuration.MD013 = false; # product docs are prose; don't hard-wrap them at 80 columns
              settings.configuration.MD060 = false; # don't require table pipes to line up across rows
            };

            # Extension sources, package.json, language configuration, the
            # TextMate grammar and Markdown (it aligns table columns; prose
            # lines are left unwrapped). markdownlint still lints Markdown.
            prettier = {
              enable = true;
              types_or = ["javascript" "ts" "json" "yaml" "markdown"];
              excludes = [vendoredThemes];
            };

            # Strict TypeScript type check (T-0001); a type error fails the commit.
            tsc = {
              enable = true;
              name = "tsc";
              entry = "${typecheck}/bin/typecheck";
              files = "(\\.(ts|mts|cts)$)|(^tsconfig\\.json$)|(^package(-lock)?\\.json$)";
              pass_filenames = false;
            };

            check-json = {
              enable = true;
              excludes = [vendoredThemes];
            };
            check-yaml.enable = true;
            check-merge-conflicts.enable = true;
            end-of-file-fixer.enable = true;
            trim-trailing-whitespace.enable = true;
          };
        };
      in {
        checks.pre-commit-check = pre-commit-check;

        packages.typecheck = typecheck;

        devShells.default = pkgs.mkShell {
          name = "vscode-ledger";

          packages = [
            nodejs # node + npm, for TypeScript, the test runner and bundling
            pkgs.vsce # package and publish the extension
            pkgs.ledger # the CLI the extension runs to report journal errors
            typecheck # the type check the `tsc` git hook runs
          ];

          buildInputs = pre-commit-check.enabledPackages;

          shellHook = ''
            ${pre-commit-check.shellHook}
          '';
        };
      }
    );
}
