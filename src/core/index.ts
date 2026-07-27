import { constants, promises as fs } from "node:fs";
import path from "node:path";
import {
  MAX_REFERENCE_BYTES, MAX_REFERENCE_LINES, PUBLIC_TEXT_EXTENSIONS,
  PackageReferenceError, type PackageReferenceErrorCode,
  type PackageReferenceReadOptionsV1, type PackageReferenceReadResultV1,
  type PackageReferenceRegistrationV1,
} from "../contracts/v1/index.js";

function fail(code: PackageReferenceErrorCode, message: string): never { throw new PackageReferenceError(code, message); }
function comparable(value: string): string { return process.platform === "win32" ? path.normalize(value).toLowerCase() : path.normalize(value); }
function within(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}
function validateSlice(options: PackageReferenceReadOptionsV1): void {
  if (options.offset !== undefined && (!Number.isSafeInteger(options.offset) || options.offset < 1)) fail("invalid_resource_path", "Reference offset must be a positive integer.");
  if (options.limit !== undefined && (!Number.isSafeInteger(options.limit) || options.limit < 0)) fail("invalid_resource_path", "Reference limit must be a non-negative integer.");
}

export function normalizePublicPath(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.includes("\0") || value.includes("\\") || path.posix.isAbsolute(value) || /^[A-Za-z]:/.test(value) || value.startsWith("//")) {
    fail("invalid_resource_path", "Resource path must be normalized POSIX-relative text.");
  }
  const normalized = path.posix.normalize(value);
  if (normalized !== value || normalized === "." || normalized === ".." || normalized.startsWith("../")) fail("invalid_resource_path", "Resource path escapes its public namespace.");
  return normalized;
}

export async function readRegisteredReference(
  registrations: readonly PackageReferenceRegistrationV1[], packageName: string,
  publicPathValue: string, options: PackageReferenceReadOptionsV1 = {},
): Promise<PackageReferenceReadResultV1> {
  validateSlice(options);
  const matches = registrations.filter((entry) => entry.packageName === packageName);
  if (matches.length === 0) fail("package_missing", "Requested package reference owner is not registered.");
  const roots = new Set(matches.map((entry) => comparable(entry.packageRoot)));
  if (roots.size !== 1) fail("package_ambiguous", "Requested package is active from multiple roots.");
  const owner = matches[0]! as PackageReferenceRegistrationV1 & { readonly rootDevice?: number; readonly rootInode?: number };
  const publicPath = normalizePublicPath(publicPathValue);
  const mount = [...owner.publicMounts].sort((a, b) => b.prefix.length - a.prefix.length).find((candidate) => publicPath.startsWith(candidate.prefix));
  if (!mount) fail("resource_not_public", "Requested path is not public.");
  const suffix = publicPath.slice(mount.prefix.length);
  if (!suffix) fail("resource_not_file", "Requested path does not identify a file.");

  let root: string;
  let mountRoot: string;
  let target: string;
  try {
    root = await fs.realpath(owner.packageRoot);
    const rootStat = await fs.stat(root);
    if ((owner.rootDevice !== undefined && owner.rootDevice !== rootStat.dev) || (owner.rootInode !== undefined && owner.rootInode !== rootStat.ino)) fail("resource_changed", "Package root identity changed after registration.");
    mountRoot = await fs.realpath(path.join(root, ...normalizePublicPath(mount.directory).split("/")));
    const registeredMount = (mount as typeof mount & { readonly canonicalDirectory?: string }).canonicalDirectory;
    if (registeredMount !== undefined && comparable(registeredMount) !== comparable(mountRoot)) fail("resource_changed", "Public mount identity changed after registration.");
    target = await fs.realpath(path.join(mountRoot, ...suffix.split("/")));
  } catch (error) {
    if (error instanceof PackageReferenceError) throw error;
    if (["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) fail("resource_missing", "Requested public resource does not exist.");
    fail("resource_unavailable", "Requested public resource could not be resolved.");
  }
  if (!within(root, mountRoot) || !within(root, target) || !within(mountRoot, target)) fail("resource_escape", "Resolved resource escapes its declared public mount.");
  const extension = path.extname(target).toLowerCase();
  if (!(PUBLIC_TEXT_EXTENSIONS as readonly string[]).includes(extension) || !mount.extensions.includes(extension)) fail("unsupported_extension", "Requested resource type is not public text.");

  let handle: Awaited<ReturnType<typeof fs.open>> | undefined;
  try {
    handle = await fs.open(target, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    const opened = await handle.stat();
    if (!opened.isFile()) fail("resource_not_file", "Requested resource is not a regular file.");
    const postTarget = await fs.realpath(target);
    const postStat = await fs.stat(postTarget);
    if (comparable(postTarget) !== comparable(target) || !within(root, postTarget) || !within(mountRoot, postTarget) || postStat.dev !== opened.dev || postStat.ino !== opened.ino) fail("resource_changed", "Resource identity changed while it was being opened.");
    const buffer = Buffer.alloc(MAX_REFERENCE_BYTES + 1);
    let bytesRead = 0;
    while (bytesRead < buffer.length) {
      const result = await handle.read(buffer, bytesRead, buffer.length - bytesRead, bytesRead);
      if (result.bytesRead === 0) break;
      bytesRead += result.bytesRead;
    }
    if (bytesRead > MAX_REFERENCE_BYTES) fail("resource_too_large", "Requested resource exceeds the byte limit.");
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, bytesRead)); }
    catch { fail("resource_unavailable", "Requested public resource is not valid UTF-8 text."); }
    const lines = text.split(/\r?\n/);
    if (lines.length > MAX_REFERENCE_LINES) fail("resource_too_large", "Requested resource exceeds the line limit.");
    const start = (options.offset ?? 1) - 1;
    const output = lines.slice(start, options.limit === undefined ? undefined : start + options.limit).join("\n");
    return { ref: { packageName: owner.packageName, path: publicPath }, text: output, lines: output ? output.split(/\r?\n/).length : 0, totalLines: lines.length, provenance: { packageName: owner.packageName, packageVersion: owner.packageVersion, publicMount: mount.prefix } };
  } catch (error) {
    if (error instanceof PackageReferenceError) throw error;
    return fail("resource_unavailable", "Requested public resource could not be read.");
  } finally { await handle?.close(); }
}
