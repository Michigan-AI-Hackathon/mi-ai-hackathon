import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const profileForm = readFileSync("src/app/onboarding/ProfileForm.tsx", "utf8");
const dashboard = readFileSync("src/app/(app)/dashboard/page.tsx", "utf8");

assert.match(profileForm, /Build your profile/);
assert.match(profileForm, /Basic details/);
assert.match(profileForm, /Your photo/);
assert.match(profileForm, /What you want to build/);
assert.doesNotMatch(profileForm, /How will you get a team\?/);
assert.match(profileForm, /uploading \|\| resumeBusy/);

assert.match(dashboard, /Build your profile/);
assert.match(dashboard, /Complete payment/);
assert.match(dashboard, /Find your team/);
assert.match(dashboard, /TeamPathChoice/);
assert.match(dashboard, /Finish your team/);
assert.match(dashboard, /School sponsorship/);

console.log("registration flow presentation checks passed");
