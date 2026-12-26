import { admin } from "./helpers";

/** Repeated local runs would otherwise hit the sign-up and login limits. */
export default async function setup() {
  const { error } = await admin.from("rate_limits").delete().neq("key", "");
  if (error) throw new Error(`Local database not ready: ${error.message}`);
}
