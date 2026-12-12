export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { restoreSnapshot } = await import("./lib/db/persist");
  const r = await restoreSnapshot();
  if (r !== "dezactivat") console.log(`[persist] snapshot Supabase: ${r}`);
}
