const { execFileSync, fork } = require("child_process");
const { join } = require("path");
const fs = require("fs");
const cliTests = require("./cli.js");
const file = global.coverage ? "/../src/cli.js" : "/../dist/ncc/cli.js";

jest.setTimeout(20000);

for (const cliTest of cliTests) {
  it(`should execute "ncc ${(cliTest.args || []).join(" ")}"`, async () => {
    const ps = fork(join(__dirname, file), cliTest.args || [], {
      stdio: "pipe",
      env: { ...process.env, ...cliTest.env },
    });
    let stderr = "", stdout = "";
    ps.stderr.on("data", chunk => stderr += chunk.toString());
    ps.stdout.on("data", chunk => stdout += chunk.toString());
    const expected = cliTest.expect || { code: 0 };
    let timedOut = false;
    if (cliTest.timeout)
      setTimeout(() => {
        timedOut = true;
        ps.kill();
      }, cliTest.timeout);
    const code = await new Promise(resolve => ps.on("close", resolve));
    if (typeof expected === "function")
      expect(expected(code, stdout, stderr, timedOut)).toBe(true);
    else {
      if ("code" in expected)
        expect(code).toBe(expected.code);
      if ("timeout" in expected)
        expect(timedOut).toBe(true);
    }
  });
}

it.each([
  ["without a root tsconfig", false, false, "package value"],
  ["with a root tsconfig", true, false, "package value"],
  ["with an explicit TS_NODE_PROJECT", true, true, "root value"]
])("resolves aliases when building from the root %s", (_, rootConfig, explicitProject, expected) => {
  const root = fs.mkdtempSync(join(__dirname, "ncc-tsconfig-"));
  try {
    const pkg = join(root, "packages", "app");
    fs.mkdirSync(pkg, { recursive: true });
    fs.writeFileSync(join(pkg, "tsconfig.json"), JSON.stringify({
      compilerOptions: { baseUrl: ".", paths: { "@app/value": ["./value.ts"] } }
    }));
    fs.writeFileSync(join(pkg, "value.ts"), 'export default "package value";');
    fs.writeFileSync(join(pkg, "index.ts"), 'import value from "@app/value"; console.log(value);');
    if (rootConfig) {
      fs.writeFileSync(join(root, "tsconfig.json"), JSON.stringify({
        compilerOptions: { baseUrl: ".", paths: { "@app/value": ["./value.ts"] } }
      }));
      fs.writeFileSync(join(root, "value.ts"), 'export default "root value";');
    }

    const env = { ...process.env };
    delete env.TS_NODE_PROJECT;
    if (explicitProject) env.TS_NODE_PROJECT = join(root, "tsconfig.json");
    execFileSync(process.execPath, [
      join(__dirname, file), "build", join(pkg, "index.ts"), "-o", "dist", "-q", "-t", "--no-cache"
    ], {
      cwd: root,
      env
    });
    const output = execFileSync(process.execPath, [join(root, "dist", "index.js")], {
      cwd: root,
      encoding: "utf8"
    });
    expect(output.trim()).toBe(expected);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
