import assert from "node:assert/strict";
import test from "node:test";
import register from "../dist/pi/register.js";
test("tool adapter registers one canonical tool and throws sanitized failures",async()=>{let tool;register({registerTool(value){tool=value;}});assert.equal(tool.name,"read_package_reference");assert.deepEqual(Object.keys(tool.parameters.properties),["packageName","path","offset","limit"]);await assert.rejects(()=>tool.execute("call",{packageName:"@fixture/missing",path:"references/x.md"},undefined,undefined,{sessionManager:{}}),error=>{assert.match(error.message,/^package_missing:/);assert.doesNotMatch(error.message,/[A-Za-z]:\\|\/Users\//);return true;});});
