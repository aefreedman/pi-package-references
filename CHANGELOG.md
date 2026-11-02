# Changelog

## Unreleased

## 0.1.3 - 2026-11-02

- Refresh exact Pi validation dependencies and lockfile to 1.5.0 without changing optional host peer contracts.
- Verify built and independently installed packed extensions through the real Pi host, including argument coercion, schema rejection, public-path guards, and shared owner-provider identity.

## 0.1.2 - 2026-10-13

- Refresh exact Pi development dependencies and reproducible lockfiles to 1.2.0; keep runtime peers unchanged.

## 0.1.1 - 2026-09-29

### Changed

- Align development and deterministic validation with Pi 0.99.1 and TypeBox 1.3.8.
- Pin TypeScript 7.0.2, align direct Node types with the runtime floor, and require Node >=22.19.0 for the Pi runtime.
- Document neutral owner and review-policy examples without coupling reader documentation or normalization fixtures to `pi-workflow`.
- Replace obsolete Configurator activation advice with explicit Pi package installation and extension activation instructions.
- Ship compiled runtime code, public declarations, and the Pi entry point without duplicate authored source, source maps, or repository-only fixture/eval allowlist entries.
- Validate packed consumers against the public capability-registry dependency rather than a sibling checkout.
- Publish stable GitHub releases through npm trusted publishing with provenance, exact tag/source identity checks, and safe existing-version reconciliation.

## 0.1.0 - 2026-07-28

- Added the canonical bounded reader, strict public mounts, session-scoped owner lifecycle, sanitized failures, and packed-composition coverage.
- Documented installation and the transitive capability-registry prerequisite for consumer installs.
- Added canonical GitHub metadata and configured the eventual scoped npm release for public access.
- Documented an end-to-end owner-package registration, activation, and exact-read workflow.
