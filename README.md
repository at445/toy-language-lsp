# Toy Language VS Code Extension

A VS Code extension that provides basic syntax highlighting, diagnostics, and go-to-definition for the **Toy** language using the Language Server Protocol (LSP).

## Language Overview

Toy is a Tiny/C-Minus style teaching language.

- **File extension**: `.toy`
- **Types**: `int`, `void`, `bool`
- **Keywords**: `if`, `else`, `while`, `return`, `true`, `false`
- **Comments**: `//` line comments

Example:

```toy
int factorial(int n) {
    if (n <= 1) {
        return 1;
    }
    return n * factorial(n - 1);
}

void main() {
    int x = factorial(5);
}
```

## Features

- Syntax highlighting via TextMate grammar
- Syntax and semantic diagnostics (undefined identifiers, duplicate definitions, invalid `void` variables, return type issues)
- Go to definition for functions, variables, and parameters

## Project Structure

```text
toy-language-lsp/
  client/    VS Code extension host (Language Client)
  server/    Node.js language server (LSP)
  examples/  Sample .toy files
```

## Development

### Prerequisites

- Node.js 18+
- VS Code 1.100+

### Setup

```bash
npm install
npm run compile
```

### Debug

1. Open this folder in VS Code
2. Press `F5` to launch an Extension Development Host
3. Open `examples/sample.toy` in the new window
4. Verify highlighting, diagnostics, and go-to-definition (`F12` or Ctrl+Click)

### Watch mode

```bash
npm run watch
```

## Package Locally

Create a `.vsix` package without publishing:

```bash
npm run package
```

Install the generated `.vsix` from VS Code: **Extensions > ... > Install from VSIX**.

## Publish to VS Code Marketplace

### 1. Create a publisher

Register at [Visual Studio Marketplace Publisher Management](https://marketplace.visualstudio.com/manage).

### 2. Create a Personal Access Token (PAT)

Create an Azure DevOps PAT with **Marketplace > Manage** scope:
[https://dev.azure.com](https://dev.azure.com)

### 3. Configure the extension

Edit root `package.json`:

- Set `publisher` to your Marketplace publisher ID
- Optionally update `name`, `displayName`, `description`, and `version`

### 4. Login and publish

```bash
npx vsce login <your-publisher>
npm run publish:marketplace
```

Alternatively, set the `VSCE_PAT` environment variable and run `npm run publish:marketplace` without interactive login.

### CI publishing (optional)

You can add a GitHub Actions workflow that runs `vsce publish` on release tags using a `VSCE_PAT` repository secret.

## Scripts

| Script | Description |
|--------|-------------|
| `npm run compile` | Build client and server |
| `npm run watch` | Build in watch mode |
| `npm run package` | Create `.vsix` package |
| `npm run publish:marketplace` | Publish to VS Code Marketplace |

## Author

Auto (Cursor Agent)

## License

MIT
