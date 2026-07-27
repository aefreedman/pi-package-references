import { type PackageReferenceReadOptionsV1, type PackageReferenceReadResultV1, type PackageReferenceRegistrationV1 } from "../contracts/v1/index.js";
export declare function normalizePublicPath(value: unknown): string;
export declare function readRegisteredReference(registrations: readonly PackageReferenceRegistrationV1[], packageName: string, publicPathValue: string, options?: PackageReferenceReadOptionsV1): Promise<PackageReferenceReadResultV1>;
//# sourceMappingURL=index.d.ts.map