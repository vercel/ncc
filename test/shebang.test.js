const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const shebang = require("../src/utils/shebang");
const ncc = global.coverage ? require("../src/index") : require("../");

jest.setTimeout(20000);

it.each(["\n", "\r\n", "\r"])("preserves the complete shebang terminator %j", async ending => {
  const firstLine = "#!/usr/bin/env node" + ending;
  expect((firstLine + "console.log(42);").match(shebang)[0]).toBe(firstLine);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ncc-shebang-"));
  try {
    const input = path.join(root, "input.js");
    fs.writeFileSync(input, firstLine + "console.log(42);" + ending);
    const { code } = await ncc(input, { cache: false, minify: true, quiet: true });
    expect(code.startsWith(firstLine)).toBe(true);
    const output = path.join(root, "output.js");
    fs.writeFileSync(output, code);
    expect(execFileSync(process.execPath, [output], { encoding: "utf8" }).trim()).toBe("42");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
