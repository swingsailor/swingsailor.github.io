// Accounts and storage. Each person's rows are protected by row level security in the database;
// the key below is the public one, made to be used in a browser.
const URL_ = "https://npubjyiqxwehulysnxwg.supabase.co";
const KEY = "sb_publishable_xAub3CQkg8M1e8ujhPkvDQ_sFaEzKNi";
export const sb = window.supabase.createClient(URL_, KEY, {
  auth: { flowType: "pkce", detectSessionInUrl: false, persistSession: true, autoRefreshToken: true, storageKey: "swing-sailor-auth" },
});
const ok = ({ data, error }) => { if (error) throw error; return data; };
const COLS = "id,at,text,emotions,effects,meanings,helped";

/** Finishes a Google sign-in if we've just come back from one. Returns a message when it failed. */
export async function finishSignIn() {
  const q = new URLSearchParams(location.search), code = q.get("code");
  if (!code && !q.has("error")) return "";
  history.replaceState(null, "", location.pathname);
  if (!code) return q.get("error") === "access_denied" ? "Sign-in was cancelled." : "Google couldn't sign you in. Please try again.";
  const { error } = await sb.auth.exchangeCodeForSession(code);
  return error ? "That sign-in didn't finish. Please try again." : "";
}
export const session = async () => (await sb.auth.getSession()).data.session;
export const google = () => sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } } }).then(ok);
export const signOut = (scope) => sb.auth.signOut({ scope });

export async function load(uid) {
  const profile = ok(await sb.from("profiles").select("name,aside").eq("user_id", uid).maybeSingle());
  const entries = [];
  for (let from = 0; ; from += 1000) {
    const page = ok(await sb.from("reflections").select(COLS).order("at", { ascending: false }).order("id").range(from, from + 999));
    entries.push(...page);
    if (page.length < 1000) break;
  }
  return { profile, entries };
}
export const saveProfile = async (p) => ok(await sb.from("profiles").upsert({ name: p.name, aside: p.aside }));
export async function saveEntries(list) {
  for (let i = 0; i < list.length; i += 200)
    ok(await sb.from("reflections").upsert(list.slice(i, i + 200).map(({ id, at, text, emotions, effects, meanings, helped }) => ({ id, at, text, emotions, effects, meanings, helped })), { onConflict: "user_id,id" }));
}
export const removeEntry = async (id) => ok(await sb.from("reflections").delete().eq("id", id));
export const deleteAccount = async () => ok(await sb.rpc("delete_my_account"));
