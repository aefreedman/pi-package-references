export const PACKAGE_REFERENCE_CONTRACT_VERSION = 1 as const;
export const MAX_REFERENCE_BYTES = 50 * 1024;
export const MAX_REFERENCE_LINES = 2000;
export const PUBLIC_TEXT_EXTENSIONS = [".md", ".markdown", ".txt", ".json", ".yaml", ".yml"] as const;
export type PackageReferenceErrorCode = "package_missing" | "package_ambiguous" | "package_identity_mismatch" | "incompatible_contract" | "invalid_resource_path" | "resource_not_public" | "resource_missing" | "resource_unavailable" | "resource_not_file" | "unsupported_extension" | "resource_too_large" | "resource_escape" | "resource_changed" | "duplicate_public_mount";
export interface PackageReference { readonly packageName: string; readonly path: string; }
export interface PublicMountV1 { readonly prefix: string; readonly directory: string; readonly extensions: readonly string[]; }
export interface PackageReferenceRegistrationV1 { readonly contractVersion: 1; readonly packageName: string; readonly packageVersion: string; readonly packageRoot: string; readonly registeredBy: string; readonly publicMounts: readonly PublicMountV1[]; }
export interface PackageReferenceReadOptionsV1 { readonly offset?: number; readonly limit?: number; }
export interface PackageReferenceReadResultV1 { readonly ref: PackageReference; readonly text: string; readonly lines: number; readonly totalLines: number; readonly provenance: { readonly packageName: string; readonly packageVersion: string; readonly publicMount: string; }; }
export class PackageReferenceError extends Error { constructor(readonly code: PackageReferenceErrorCode, message: string) { super(message); this.name = "PackageReferenceError"; } }
