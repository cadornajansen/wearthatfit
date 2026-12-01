import { spawnSync } from "node:child_process"
import {
  existsSync,
  readdirSync,
  mkdirSync,
  mkdtempSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { founderInvitationEmail } from "../lib/founder-invitation.ts"

type Grant = {
  name: string | null
  owner: string
  email: string
  active: boolean
  expires: string | null
  revoked: string | null
  attempted: string | null
  delivery: string | null
}

function query(sql: string, variables: Record<string, string>): string {
  if (process.env.FOUNDER_PASS_DB_TARGET === "hosted") {
    const cli = process.env.npm_execpath
    if (!cli) throw new Error("Run this command using pnpm founder-pass.")
    const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname
    const project = /^([a-z0-9]+)\.supabase\.co$/.exec(host)?.[1]
    if (!project)
      throw new Error(
        "Set NEXT_PUBLIC_SUPABASE_URL to the hosted Studio project."
      )
    const dir = mkdtempSync(join(tmpdir(), "wearthat-founder-query-"))
    const file = join(dir, "query.sql")
    try {
      // The hosted CLI takes SQL files without psql bindings. Encode each value as data.
      writeFileSync(
        file,
        sql.replace(
          /:'(\w+)'/g,
          (_, name: string) =>
            "convert_from(decode('" +
            Buffer.from(variables[name]).toString("hex") +
            "','hex'),'UTF8')"
        ),
        { mode: 0o600 }
      )
      const args = [
        "dlx",
        "supabase@3.4.0",
        "db",
        "query",
        "--remote=" + project,
        "--yes",
        "--output-format",
        "json",
        "--file",
        file,
      ]
      const binary = cli.endsWith(".exe")
      const run = spawnSync(
        binary ? cli : process.execPath,
        binary ? args : [cli, ...args],
        {
          encoding: "utf8",
          windowsHide: true,
        }
      )
      if (run.error) throw run.error
      if (run.status !== 0)
        throw new Error(run.stderr.trim() || run.stdout.trim())
      // Interactive sessions return an array. Agent sessions wrap it in { rows }.
      const output = JSON.parse(run.stdout)
      const rows = Array.isArray(output) ? output : output?.rows
      if (!Array.isArray(rows))
        throw new Error("Unexpected response from the hosted Supabase CLI.")
      const value = rows[0]?.result
      return typeof value === "string" ? value : (JSON.stringify(value) ?? "")
    } finally {
      rmSync(file, { force: true })
      rmdirSync(dir)
    }
  }
  if (
    process.env.FOUNDER_PASS_DB_TARGET &&
    process.env.FOUNDER_PASS_DB_TARGET !== "local"
  )
    throw new Error("Use local or hosted for FOUNDER_PASS_DB_TARGET.")
  const port = process.env.FOUNDER_PASS_DB_PORT ?? "54322"
  if (
    !/^\d{1,5}$/.test(port) ||
    Number(port) < 1 ||
    Number(port) > 65535 ||
    process.env.PGSERVICE ||
    [process.env.PGHOST, process.env.PGHOSTADDR].some(
      (host) => host && !["localhost", "127.0.0.1", "::1"].includes(host)
    )
  ) {
    throw new Error(
      "Founder Pass administration requires a local PostgreSQL connection."
    )
  }
  const args = [
    "-X",
    "-qAt",
    "-w",
    "-h",
    "127.0.0.1",
    "-p",
    port,
    "-U",
    "postgres",
    "-d",
    "postgres",
    "-v",
    "ON_ERROR_STOP=1",
  ]
  for (const [key, value] of Object.entries(variables))
    args.push("-v", key + "=" + value)
  args.push("-f", "-")
  const options = { input: sql, encoding: "utf8" as const, windowsHide: true }
  let result = spawnSync("psql", args, options)
  if (result.error && process.platform === "win32") {
    const installs = join(
      process.env.ProgramFiles ?? "C:/Program Files",
      "PostgreSQL"
    )
    const binary =
      existsSync(installs) &&
      readdirSync(installs)
        .reverse()
        .map((version) => join(installs, version, "bin", "psql.exe"))
        .find((file) => existsSync(file))
    if (binary) result = spawnSync(binary, args, options)
  }
  if (result.error)
    throw new Error("Install the PostgreSQL psql client and add it to PATH.")
  if (result.status !== 0) {
    if (result.stderr.includes("no rows returned for"))
      throw new Error(
        "No matching verified account. Ask the tester to sign up with that email, then retry."
      )
    if (result.stderr.includes("more than one row"))
      throw new Error(
        "Multiple matching accounts. Use the verified user's UUID."
      )
    throw new Error(result.stderr.trim())
  }
  return result.stdout.trim()
}

async function managePass(): Promise<void> {
  const [action, rawAccount, ...extra] = process.argv.slice(2)
  const account = rawAccount?.trim() ?? ""
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(account)
  if (
    !["grant", "revoke"].includes(action) ||
    extra.length ||
    (!uuid && !/^[^\s@]+@[^\s@]+$/.test(account))
  )
    throw new Error(
      "Usage: pnpm founder-pass <grant|revoke> <verified-email|user-id>"
    )

  const mode = process.env.FOUNDER_PASS_EMAIL_MODE ?? "preview"
  if (!["preview", "resend"].includes(mode))
    throw new Error("Use preview or resend for FOUNDER_PASS_EMAIL_MODE.")
  const predicate = uuid
    ? "id = :'account'::uuid"
    : "lower(email) = lower(:'account')"
  const verified =
    action === "grant" || !uuid
      ? "and email is not null and email_confirmed_at is not null"
      : ""
  const mutation =
    action === "grant"
      ? "insert into public.founder_passes(owner_id) select id from matched where id=(select id from matched) on conflict (owner_id) do update set owner_id=excluded.owner_id"
      : "update public.founder_passes set revoked_at=coalesce(revoked_at,now()) where owner_id=(select id from matched)"
  const sql = `with matched as (
  select id,email from auth.users where deleted_at is null and ${predicate} ${verified} for share
), pass as (${mutation} returning *)
select json_build_object('owner',u.id,'email',u.email,'name',p.display_name,'expires',f.expires_at,'revoked',f.revoked_at,
  'active',f.granted_at<=now() and now()<f.expires_at and f.revoked_at is null,
  'attempted',f.email_attempted_at,'delivery',f.email_delivery_id) as result
from matched u left join pass f on f.owner_id=u.id left join public.profiles p on p.id=u.id;`
  const row = query(sql, { account })
  if (!row)
    throw new Error(
      "No matching verified account. Ask the tester to sign up with that email."
    )
  const grant: Grant = JSON.parse(row)
  if (!grant.expires) {
    console.log("This account has no Founder Pass.")
    return
  }
  console.log(
    grant.revoked ? "Revoked" : grant.active ? "Active" : "Expired",
    "·",
    grant.owner,
    "· expires",
    grant.expires
  )
  if (action !== "grant" || !grant.active) return
  if (grant.delivery && mode === "resend") {
    console.log("Email already accepted by Resend:", grant.delivery)
    return
  }
  const until = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(grant.expires))
  const studioUrl = new URL(
    "/studio",
    process.env.FOUNDER_PASS_APP_URL ?? "http://localhost:3000"
  ).href
  const email = {
    from: process.env.FOUNDER_PASS_FROM ?? "WearThatFit <hello@wearthat.fit>",
    to: [grant.email],
    ...founderInvitationEmail(grant.name, studioUrl, until),
  }
  if (mode === "preview") {
    const dir = join(tmpdir(), "wearthat-founder-mail")
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    const file = join(dir, grant.owner + ".html")
    writeFileSync(file, email.html, { mode: 0o600 })
    console.log("Local email preview:", file)
    return
  }
  const key = process.env.RESEND_API_KEY
  if (!key)
    throw new Error(
      "Pass granted. Add RESEND_API_KEY in .env.local and repeat the grant to send the email."
    )
  const attempt = query(
    `update public.founder_passes set email_attempted_at=coalesce(email_attempted_at,now())
    where owner_id=:'owner'::uuid and revoked_at is null and expires_at>now() and email_delivery_id is null
    returning email_attempted_at as result;`,
    { owner: grant.owner }
  )
  if (!attempt) return
  if (Date.now() - Date.parse(attempt) >= 23 * 3600_000)
    throw new Error(
      "Pass active. Check the prior attempt in Resend before resending; its idempotency window may have expired."
    )
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      "Idempotency-Key": "founder-pass/" + grant.owner,
    },
    body: JSON.stringify(email),
  })
  if (!response.ok)
    throw new Error(
      "Pass active. Resend returned HTTP " +
        response.status +
        ". Check the sender and API key, then retry the same grant."
    )
  const { id } = await response.json()
  if (typeof id !== "string" || !id)
    throw new Error("Pass active. Resend returned no delivery ID.")
  query(
    "update public.founder_passes set email_delivery_id=:'delivery' where owner_id=:'owner'::uuid and email_delivery_id is null returning email_delivery_id as result;",
    { owner: grant.owner, delivery: id }
  )
  console.log("Email accepted by Resend:", id)
}
managePass().catch((error: Error) => {
  console.error(error.message)
  process.exitCode = 1
})
