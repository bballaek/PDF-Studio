// Compiles lib/ to CommonJS so Node's test runner can load it. Uses the
// TypeScript already installed, so the tests need no extra package.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const source = path.join(__dirname, '..', 'lib');
const output = path.join(__dirname, '.build');
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output);
for (const file of fs.readdirSync(source).filter((name) => name.endsWith('.ts'))) {
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(source, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  fs.writeFileSync(path.join(output, file.replace(/\.ts$/, '.js')), outputText);
}
