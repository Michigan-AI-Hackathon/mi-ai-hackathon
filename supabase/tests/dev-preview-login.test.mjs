import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const testLogin = readFileSync("src/app/login/TestLogin.tsx", "utf8");

assert.match(testLogin, /\/dev\/preview\?as=/);
assert.doesNotMatch(testLogin, /signInWithPassword/);
assert.doesNotMatch(testLogin, /auth\.signUp/);

console.log("dev preview login checks passed");
