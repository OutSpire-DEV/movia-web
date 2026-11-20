import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { format } from "oxfmt";
import { afterEach, describe, expect, it } from "vitest";

const binary = resolve("node_modules/oxlint/bin/oxlint");
const config = resolve(".oxlintrc.json");
const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

function lint(source: string, fix = false) {
  const directory = mkdtempSync(join(tmpdir(), "movia-module-order-"));
  directories.push(directory);
  const filename = join(directory, "example.ts");
  writeFileSync(filename, source);
  const result = spawnSync(
    binary,
    [
      "--config",
      config,
      "--allow",
      "all",
      "--deny",
      "sort-imports",
      "--deny",
      "movia/sort-exports",
      "--format",
      "json",
      ...(fix ? ["--fix"] : []),
      filename,
    ],
    { encoding: "utf8" },
  );
  if (result.error) throw result.error;
  return {
    status: result.status,
    report: JSON.parse(result.stdout),
    source: readFileSync(filename, "utf8"),
  };
}

describe("import·export 정렬 설정", () => {
  it("정렬되지 않은 import 이름과 export 목록·경로를 검사하고 수정한다", () => {
    const source =
      'import { z, a } from "lib";\nexport { z, a } from "./z";\nexport type { Z, A } from "./a";\n';
    expect(lint(source).status).toBe(1);
    const result = lint(source, true);
    expect(result.status).toBe(0);
    expect(result.source).toContain('import { a, z } from "lib";');
    expect(result.source).toContain('export { a, z } from "./z";');
    expect(result.source).toContain('export type { A, Z } from "./a";');
    expect(result.source.indexOf('from "./a"')).toBeLessThan(result.source.indexOf('from "./z"'));
    expect(lint(result.source).status).toBe(0);
  });

  it("일반 import 문장을 정렬해도 초기화·CSS import의 상대 순서를 유지한다", async () => {
    const result = await format(
      "example.ts",
      'import "z-polyfill";\nimport Z from "./z";\nimport "a-polyfill";\nimport B from "b";\nimport A from "a";\nimport "./z.css";\nimport "./a.css";\n',
      { sortImports: { ignoreCase: true, sortSideEffects: false } },
    );
    expect(result.errors).toHaveLength(0);
    const sideEffects = result.code.match(/^import "[^"]+";/gm);
    expect(sideEffects).toEqual([
      'import "z-polyfill";',
      'import "a-polyfill";',
      'import "./z.css";',
      'import "./a.css";',
    ]);
    expect(result.code.indexOf('from "a"')).toBeLessThan(result.code.indexOf('from "b"'));
  });

  it("주석이 포함된 export를 자동 수정으로 삭제하지 않는다", () => {
    const source = 'export { z, /* keep with a */ a } from "./a";\n';
    const result = lint(source, true);
    expect(result.status).toBe(1);
    expect(result.source).toBe(source);
    expect(
      result.report.diagnostics.some((issue: { code: string }) =>
        issue.code.includes("sort-exports"),
      ),
    ).toBe(true);
  });
});
