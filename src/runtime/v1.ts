import { promises as fs } from "node:fs";
import path from "node:path";
import { createCapabilityRegistry, type RegistrationToken, type RegistryRecord } from "@aefree/pi-capability-registry";
import { normalizePublicPath } from "../core/index.js";
import {
  PACKAGE_REFERENCE_CONTRACT_VERSION, PUBLIC_TEXT_EXTENSIONS, PackageReferenceError,
  type PackageReferenceRegistrationV1, type PublicMountV1,
} from "../contracts/v1/index.js";

const KEY = "@aefree/pi-package-references/owners/v1";
type StoredOwner = RegistryRecord & PackageReferenceRegistrationV1 & {
  readonly id: string;
  readonly rootDevice: number;
  readonly rootInode: number;
  readonly owner: { readonly packageName: string; readonly packageVersion: string; readonly packageRoot: string; readonly registeredBy: string };
};
const registry = createCapabilityRegistry<StoredOwner>({
  registryKey: KEY, contractVersion: 1, compatibleVersions: [1],
  validate(value: unknown) {
    const candidate = value as Partial<StoredOwner>;
    if (candidate.contractVersion !== 1 || !Array.isArray(candidate.publicMounts)) throw new Error("invalid package reference registration");
  },
});
function within(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}
async function validateMount(packageRoot: string, mount: PublicMountV1, prefixes: Set<string>): Promise<PublicMountV1 & { readonly canonicalDirectory: string }> {
  const prefix = `${normalizePublicPath(mount.prefix).replace(/\/$/, "")}/`;
  if (prefixes.has(prefix)) throw new PackageReferenceError("duplicate_public_mount", "Public mount prefix is declared more than once.");
  prefixes.add(prefix);
  const directory = normalizePublicPath(mount.directory);
  let canonicalDirectory: string;
  try { canonicalDirectory = await fs.realpath(path.join(packageRoot, ...directory.split("/"))); }
  catch { throw new PackageReferenceError("resource_unavailable", "A declared public mount is unavailable."); }
  if (!within(packageRoot, canonicalDirectory)) throw new PackageReferenceError("resource_escape", "Public mount escapes the package root.");
  const extensions = [...new Set(mount.extensions.map((extension) => extension.toLowerCase()))];
  if (extensions.length === 0 || extensions.some((extension) => !(PUBLIC_TEXT_EXTENSIONS as readonly string[]).includes(extension))) throw new PackageReferenceError("unsupported_extension", "Public mounts may declare only supported text extensions.");
  return { prefix, directory, extensions, canonicalDirectory };
}

export async function registerPackageReferenceOwnerV1(scope: object, input: PackageReferenceRegistrationV1): Promise<RegistrationToken> {
  if (input.contractVersion !== PACKAGE_REFERENCE_CONTRACT_VERSION) throw new PackageReferenceError("incompatible_contract", "Unsupported package-reference contract.");
  let packageRoot: string;
  let manifest: { name?: unknown; version?: unknown };
  try {
    packageRoot = await fs.realpath(input.packageRoot);
    manifest = JSON.parse(await fs.readFile(path.join(packageRoot, "package.json"), "utf8"));
  } catch { throw new PackageReferenceError("package_identity_mismatch", "Package registration identity could not be verified."); }
  if (manifest.name !== input.packageName || manifest.version !== input.packageVersion) throw new PackageReferenceError("package_identity_mismatch", "Registration identity does not match package.json.");
  const prefixes = new Set<string>();
  const rootStat = await fs.stat(packageRoot);
  const publicMounts: Array<PublicMountV1 & { readonly canonicalDirectory: string }> = [];
  for (const mount of input.publicMounts) publicMounts.push(await validateMount(packageRoot, mount, prefixes));
  return registry.register(scope, {
    ...input, packageRoot, publicMounts, rootDevice: rootStat.dev, rootInode: rootStat.ino, id: `package-reference:${input.packageName}:${packageRoot}`,
    owner: { packageName: input.packageName, packageVersion: input.packageVersion, packageRoot, registeredBy: input.registeredBy },
  });
}
export function packageReferenceOwnersV1(scope: object): readonly PackageReferenceRegistrationV1[] {
  const catalog = registry.catalog(scope);
  if (catalog.status === "incompatible") throw new PackageReferenceError("incompatible_contract", "Only incompatible package-reference owner contracts are registered.");
  return registry.snapshotCompatible(scope);
}
export function unregisterPackageReferenceOwnerV1(token: RegistrationToken | undefined): boolean { return registry.unregister(token); }
