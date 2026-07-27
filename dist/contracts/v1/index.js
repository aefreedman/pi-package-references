export const PACKAGE_REFERENCE_CONTRACT_VERSION = 1;
export const MAX_REFERENCE_BYTES = 50 * 1024;
export const MAX_REFERENCE_LINES = 2000;
export const PUBLIC_TEXT_EXTENSIONS = [".md", ".markdown", ".txt", ".json", ".yaml", ".yml"];
export class PackageReferenceError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
        this.name = "PackageReferenceError";
    }
}
//# sourceMappingURL=index.js.map