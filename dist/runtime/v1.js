import { promises as fs } from "node:fs";
import path from "node:path";
import { createCapabilityRegistry } from "@aefree/pi-capability-registry";
import { normalizePublicPath } from "../core/index.js";
import { PACKAGE_REFERENCE_CONTRACT_VERSION, PUBLIC_TEXT_EXTENSIONS, PackageReferenceError, } from "../contracts/v1/index.js";
const KEY = "@aefree/pi-package-references/owners/v1";
const registry = createCapabilityRegistry({
    registryKey: KEY, contractVersion: 1, compatibleVersions: [1],
    validate(value) {
        const candidate = value;
        if (candidate.contractVersion !== 1 || !Array.isArray(candidate.publicMounts))
            throw new Error("invalid package reference registration");
    },
});
function within(root, target) {
    const relative = path.relative(root, target);
    return relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}
async function validateMount(packageRoot, mount, prefixes) {
    const prefix = `${normalizePublicPath(mount.prefix).replace(/\/$/, "")}/`;
    if (prefixes.has(prefix))
        throw new PackageReferenceError("duplicate_public_mount", "Public mount prefix is declared more than once.");
    prefixes.add(prefix);
    const directory = normalizePublicPath(mount.directory);
    let canonicalDirectory;
    try {
        canonicalDirectory = await fs.realpath(path.join(packageRoot, ...directory.split("/")));
    }
    catch {
        throw new PackageReferenceError("resource_unavailable", "A declared public mount is unavailable.");
    }
    if (!within(packageRoot, canonicalDirectory))
        throw new PackageReferenceError("resource_escape", "Public mount escapes the package root.");
    const extensions = [...new Set(mount.extensions.map((extension) => extension.toLowerCase()))];
    if (extensions.length === 0 || extensions.some((extension) => !PUBLIC_TEXT_EXTENSIONS.includes(extension)))
        throw new PackageReferenceError("unsupported_extension", "Public mounts may declare only supported text extensions.");
    return { prefix, directory, extensions, canonicalDirectory };
}
export async function registerPackageReferenceOwnerV1(scope, input) {
    if (input.contractVersion !== PACKAGE_REFERENCE_CONTRACT_VERSION)
        throw new PackageReferenceError("incompatible_contract", "Unsupported package-reference contract.");
    let packageRoot;
    let manifest;
    try {
        packageRoot = await fs.realpath(input.packageRoot);
        manifest = JSON.parse(await fs.readFile(path.join(packageRoot, "package.json"), "utf8"));
    }
    catch {
        throw new PackageReferenceError("package_identity_mismatch", "Package registration identity could not be verified.");
    }
    if (manifest.name !== input.packageName || manifest.version !== input.packageVersion)
        throw new PackageReferenceError("package_identity_mismatch", "Registration identity does not match package.json.");
    const prefixes = new Set();
    const rootStat = await fs.stat(packageRoot);
    const publicMounts = [];
    for (const mount of input.publicMounts)
        publicMounts.push(await validateMount(packageRoot, mount, prefixes));
    return registry.register(scope, {
        ...input, packageRoot, publicMounts, rootDevice: rootStat.dev, rootInode: rootStat.ino, id: `package-reference:${input.packageName}:${packageRoot}`,
        owner: { packageName: input.packageName, packageVersion: input.packageVersion, packageRoot, registeredBy: input.registeredBy },
    });
}
export function packageReferenceOwnersV1(scope) {
    const catalog = registry.catalog(scope);
    if (catalog.status === "incompatible")
        throw new PackageReferenceError("incompatible_contract", "Only incompatible package-reference owner contracts are registered.");
    return registry.snapshotCompatible(scope);
}
export function unregisterPackageReferenceOwnerV1(token) { return registry.unregister(token); }
//# sourceMappingURL=v1.js.map