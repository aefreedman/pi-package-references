import assert from "node:assert/strict";
import test from "node:test";
import { normalizePublicPath, PackageReferenceError } from "../dist/index.js";
test("requires exact normalized public paths", () => {
  assert.equal(normalizePublicPath("references/review/delivery-policy.md"), "references/review/delivery-policy.md");
  for (const value of ["", "../x", "references//x.md", "references/./x.md", "references\\x.md", "C:/x.md"]) {
    assert.throws(() => normalizePublicPath(value), (error) => error instanceof PackageReferenceError && error.code === "invalid_resource_path");
  }
});
