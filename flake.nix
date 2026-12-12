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

            # Extension sources, package.json, language configuration and the
            # TextMate grammar. Markdown is left to markdownlint.
            prettier = {
              enable = true;
              types_or = ["javascript" "ts" "json" "yaml"];
            };

            check-json.enable = true;
            check-yaml.enable = true;
            check-merge-conflicts.enable = true;
            end-of-file-fixer.enable = true;
            trim-trailing-whitespace.enable = true;
          };
        };
      in {
        checks.pre-commit-check = pre-commit-check;

        devShells.default = pkgs.mkShell {
          name = "vscode-ledger";

          packages = [
            nodejs # node + npm, for TypeScript, the test runner and bundling
            pkgs.vsce # package and publish the extension
            pkgs.ledger # the CLI the extension runs to report journal errors
          ];

          buildInputs = pre-commit-check.enabledPackages;

          shellHook = ''
            ${pre-commit-check.shellHook}
          '';
        };
      }
    );
}
