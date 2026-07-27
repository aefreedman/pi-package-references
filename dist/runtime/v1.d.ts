import { type RegistrationToken } from "@aefree/pi-capability-registry";
import { type PackageReferenceRegistrationV1 } from "../contracts/v1/index.js";
export declare function registerPackageReferenceOwnerV1(scope: object, input: PackageReferenceRegistrationV1): Promise<RegistrationToken>;
export declare function packageReferenceOwnersV1(scope: object): readonly PackageReferenceRegistrationV1[];
export declare function unregisterPackageReferenceOwnerV1(token: RegistrationToken | undefined): boolean;
//# sourceMappingURL=v1.d.ts.map