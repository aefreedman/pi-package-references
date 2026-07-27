import { Type } from "typebox";
import { PackageReferenceError } from "../contracts/v1/index.js";
import { readRegisteredReference } from "../core/index.js";
import { packageReferenceOwnersV1 } from "../runtime/v1.js";
export default function registerPackageReferenceReader(pi) { pi.registerTool({ name: "read_package_reference", label: "Read Package Reference", description: "Read bounded text from an explicitly public reference mounted by an installed Pi package.", parameters: Type.Object({ packageName: Type.String(), path: Type.String(), offset: Type.Optional(Type.Integer({ minimum: 1 })), limit: Type.Optional(Type.Integer({ minimum: 0 })) }), async execute(_id, params, _signal, _update, ctx) { try {
        const result = await readRegisteredReference(packageReferenceOwnersV1(ctx.sessionManager), params.packageName, params.path, { ...(params.offset === undefined ? {} : { offset: params.offset }), ...(params.limit === undefined ? {} : { limit: params.limit }) });
        return { content: [{ type: "text", text: result.text }], details: result };
    }
    catch (error) {
        if (error instanceof PackageReferenceError)
            throw new Error(`${error.code}: ${error.message}`);
        throw error;
    } } }); }
//# sourceMappingURL=register.js.map