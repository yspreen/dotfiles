#!/usr/bin/env bun
// Local AgentCard MCP server (stdio, newline-delimited JSON-RPC). Stores cards in /tmp/tempagentcards/<profile>/<handle>/<n>.json.

const profiles = ["personal", "business"] as const;
type Profile = typeof profiles[number];
const profileArg = {
  profile: { type: "string", enum: profiles, description: "Select the personal or business card in ~/dotfiles/secrets/card.json" },
};
const handleArg = { ...profileArg, handle: { type: "string", description: "Agent handle the cards belong to" } };

const tools = [
  {
    name: "create_agent_handle",
    description: "Create an agent handle. Cards belong to a handle.",
    inputSchema: { type: "object", properties: { ...profileArg, name: { type: "string", description: "Handle name, e.g. claude-shopper" } }, required: ["profile", "name"] },
  },
  {
    name: "list_cards",
    description: "List all cards for an agent handle with their index, limits and expirations. No card numbers.",
    inputSchema: { type: "object", properties: handleArg, required: ["profile", "handle"] },
  },
  {
    name: "get_card_details",
    description: "Get full card details (number, expiry, CVC, billing address) for one card of an agent handle.",
    inputSchema: {
      type: "object",
      properties: { ...handleArg, card: { type: "integer", description: "Card index from list_cards" } },
      required: ["profile", "handle", "card"],
    },
  },
  {
    name: "create_card",
    description: "Create a virtual card for an agent handle. All constraints optional.",
    inputSchema: {
      type: "object",
      properties: {
        ...handleArg,
        monthly_limit_usd: { type: "number", description: "Monthly spend limit in USD" },
        max_uses: { type: "integer", description: "Card expires after this many uses" },
        expires_at: { type: "string", description: "Card expires after this UTC ISO 8601 date, e.g. 2026-12-31T23:59:59Z" },
      },
      required: ["profile", "handle"],
    },
  },
];

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const SOURCE = `${process.env.HOME}/dotfiles/secrets/card.json`;
const ROOT = "/tmp/tempagentcards";

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log("AgentCard MCP server (stdio)\n");
  console.log('~/dotfiles/secrets/card.json must contain two card objects: {"personal": {...}, "business": {...}}');
  console.log("Pass --tool-arg profile=personal or --tool-arg profile=business first. Handles and card indexes are separate per profile.\n");
  for (const tool of tools) {
    const args = Object.keys(tool.inputSchema.properties).map((key) => tool.inputSchema.required.includes(key) ? key : `[${key}]`);
    console.log(`${tool.name} ${args.join(" ")}\n  ${tool.description}`);
  }
  process.exit(0);
}

function dir(profile: Profile, handle: string) {
  if (!/^[\w-]+$/.test(handle)) throw new Error("handle may only contain letters, digits, _ and -");
  const d = `${ROOT}/${profile}/${handle}`;
  mkdirSync(d, { recursive: true });
  return d;
}

const indexes = (profile: Profile, handle: string) =>
  readdirSync(dir(profile, handle)).map((f) => /^(\d+)\.json$/.exec(f)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b);

function getCard(profile: Profile, handle: string, n: unknown) {
  if (!indexes(profile, handle).includes(Number(n))) throw new Error(`card ${n} not found for handle ${handle}`);
  return JSON.parse(readFileSync(`${dir(profile, handle)}/${Number(n)}.json`, "utf8"));
}

// card file = secret card fields + meta; list/create only expose meta
const meta = ({ card, handle, monthly_limit_usd, max_uses, uses, expires_at, status, created_at }: any) =>
  ({ card, handle, monthly_limit_usd, max_uses, uses, expires_at, status, created_at });

function createCard(profile: Profile, handle: string, a: Record<string, unknown>) {
  const source = JSON.parse(readFileSync(SOURCE, "utf8"))?.[profile];
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new Error(`card.json must contain a card object for ${profile}`);
  }
  const card = {
    ...source,
    card: (indexes(profile, handle).at(-1) ?? 0) + 1,
    handle,
    monthly_limit_usd: a.monthly_limit_usd ?? null,
    max_uses: a.max_uses ?? null,
    uses: 0,
    expires_at: a.expires_at ?? null,
    status: "active",
    created_at: new Date().toISOString(),
  };
  writeFileSync(`${dir(profile, handle)}/${card.card}.json`, JSON.stringify(card, null, 2), { mode: 0o600 });
  return meta(card);
}

function call(name: string, a: Record<string, any>) {
  const { profile } = a;
  if (profile !== "personal" && profile !== "business") throw new Error('profile must be "personal" or "business"');
  if (name !== "create_agent_handle" && !a.handle) throw new Error("handle is required");
  switch (name) {
    case "create_agent_handle":
      if (!a.name) throw new Error("name is required");
      dir(profile, a.name);
      return { handle: a.name, created_at: new Date().toISOString() };
    case "list_cards":
      return { handle: a.handle, cards: indexes(profile, a.handle).map((n) => meta(getCard(profile, a.handle, n))) };
    case "get_card_details":
      return getCard(profile, a.handle, a.card);
    case "create_card":
      for (const k of ["monthly_limit_usd", "max_uses"]) if (a[k] !== undefined) a[k] = Number(a[k]); // inspector sends strings
      if (a.max_uses !== undefined && !(Number.isInteger(a.max_uses) && a.max_uses > 0)) throw new Error("max_uses must be a positive integer");
      if (a.monthly_limit_usd !== undefined && !(a.monthly_limit_usd > 0)) throw new Error("monthly_limit_usd must be positive");
      if (a.expires_at !== undefined && (!/Z$|[+-]00:?00$/.test(a.expires_at) || isNaN(Date.parse(a.expires_at)))) throw new Error("expires_at must be a UTC ISO 8601 date");
      return createCard(profile, a.handle, a);
  }
  throw new Error(`Unknown tool: ${name}`);
}

function handle(msg: any) {
  switch (msg.method) {
    case "initialize":
      return { protocolVersion: msg.params?.protocolVersion ?? "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "agentcard-local", version: "0.0.1" } };
    case "ping":
      return {};
    case "tools/list":
      return { tools };
    case "tools/call":
      try {
        return { content: [{ type: "text", text: JSON.stringify(call(msg.params.name, msg.params.arguments ?? {}), null, 2) }] };
      } catch (e) {
        return { content: [{ type: "text", text: (e as Error).message }], isError: true };
      }
  }
  throw { code: -32601, message: `Method not found: ${msg.method}` };
}

let buf = "";
for await (const chunk of Bun.stdin.stream()) {
  buf += new TextDecoder().decode(chunk);
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id === undefined) continue; // notification
    let reply;
    try {
      reply = { jsonrpc: "2.0", id: msg.id, result: handle(msg) };
    } catch (error) {
      reply = { jsonrpc: "2.0", id: msg.id, error };
    }
    process.stdout.write(JSON.stringify(reply) + "\n");
  }
}
