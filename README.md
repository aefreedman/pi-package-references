# pi-package-references

`@aefree/pi-package-references` provides the single `read_package_reference` Pi tool for bounded text owned by independently installed packages.

Owners register narrow mounts during `session_start` with `registerPackageReferenceOwnerV1(ctx.sessionManager, registration)` and unregister the returned token during `session_shutdown`. Imports from the package root, `contracts/v1`, and `runtime/v1` have no Pi-resource registration side effects; only `extensions/index.ts` registers the tool.

A public reference uses an exact package-qualified ref:

```json
{"packageName":"@aefree/pi-workflow","path":"references/compound/guidance.md"}
```

Paths are normalized POSIX-relative, mounts and extensions are explicit, reads are capped at 50 KiB and 2,000 lines, and results expose package/version/mount provenance without installation paths. Missing, private, malformed, ambiguous, incompatible, escaping, changed, and oversized resources fail with sanitized codes.

This is a correctness boundary for trusted installed packages, not a filesystem sandbox. On Windows Node runtimes without `O_NOFOLLOW`, guarantees are canonical containment plus post-open identity/change detection; adversarial race prevention is not claimed.

The reader must be installed and active as a Pi resource package in addition to any owner package's code dependency. `pi-configurator` selects it transitively for declared owners and preserves explicit disable/filter intent until the user approves a settings repair.
