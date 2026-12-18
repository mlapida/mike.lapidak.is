---
type: post
status: published
title: "How I Built FamilyOS: Every Family Gets Its Own Database"
description: "The architecture behind FamilyOS, the system my family runs on: every family in its own isolated database on Cloudflare, an MCP server for agents, and a family agent that reads mail without acting on it."
publish_date: 2026-12-17
feature_image: /post-images/how-i-built-familyos/feature.jpg
slug: how-i-built-familyos
author: Mike Lapidakis
tags:
  - project
  - ai
  - development
  - claude
  - security
  - cloudflare
---

My family runs on FamilyOS now. Calendar, tasks, chores, shopping lists, contacts, trips, house maintenance, the kids' allowance, and a family agent called Alfred. It shows up in a web app, an iOS app, Apple's own Calendar and Contacts, an e-paper board on the wall, and inside every AI agent I use.

I built it with Claude. Not "Claude wrote some functions." Claude owned the plan as a working contributor, and I made the calls that changed the goal. More on that at the end.

The full architecture, with clickable diagrams and an interactive permission walk-through, is [here](https://claude.ai/artifact/DPTvPPVoiwjZrt3FGxupHG). This post is the short version: the decisions that mattered and why.

![Five client surfaces (web app, iOS app, AI agents over MCP, Apple's Calendar and Contacts, a wall display) pass through one edge Worker into a single household object where every permission is decided](/post-images/how-i-built-familyos/overview.webp)

## The constraint

A family system holds the most sensitive data I have. Where the kids are after school. Medical notes. Account numbers. Who has a key to the house. And I wanted agents (Claude, ChatGPT, my own) reading and writing all of it.

That rules out the usual shape of a side project. A single Postgres with a `household_id` column, a REST API, and a bearer token for "the AI" is fine until an agent reads a prompt-injected email, or I forget one `WHERE` clause. I wanted the safe path to be the only path.

![FamilyOS architecture: clients reach an edge Worker, which calls the household's own database server over RPC. Around it sit the D1 directory, R2, Queues, the Alfred object, AI Gateway, the identity provider, and the homelab backup](/post-images/how-i-built-familyos/architecture.webp)

## Every family gets its own database

The obvious design is one big database with a `household_id` column on every row, and every query remembering to filter by it. I went the other way. Every family gets its own small database, running in its own little server, and nothing else lives in it.

On Cloudflare that building block is called a Durable Object: a tiny stateful server with its own private SQLite, addressed by an ID. FamilyOS creates one per household. All of a family's reads and writes go through that one instance.

Three things fall out of that:

- **Isolation by construction.** A query physically can't reach another family's rows. There's no clause to forget.
- **Real transactions.** Check the permission, check the version, write, append to the change log and the audit log. One synchronous transaction.
- **Realtime and reminders for free.** The object holds hibernating WebSockets and an alarm that re-arms for the next due reminder.

The cost is real. Migrations run per object on wake. Cross-household lookups (which household does this sign-in belong to?) need a small D1 directory. I had to write the nightly export and restore myself. The directory holds routing only, never family content.

![Shared database versus one object per household. In the shared database, one missed WHERE clause reads another family's rows. With an object per household, no query can name the other family's object](/post-images/how-i-built-familyos/household.webp)

I'd make the same trade again. It's a boundary I never have to remember.

## Every action is one command

Every operation in FamilyOS is a `defineCommand`: input schema, output schema, permission, effect (read, mutating, destructive), and a risk tier. From that one definition the system generates the REST route, the OpenAPI entry, the MCP tool, the authorization check, the audit record, and a row in the permission test matrix.

Adding a feature means adding commands. No surface gets hand-written glue, so no surface gets a hand-written bug in its permission check.

Commands run in three steps around one transaction. Those per-family transactions are synchronous and Web Crypto is async, so a command can't encrypt inside its transaction. So: prepare (validate, encrypt, no reads), apply (one sync transaction for the check, write, change log, undo revision, and audit row), then after (notices, push).

![The three steps of every command: prepare (async validation and encryption), apply (one synchronous transaction for the permission check, write, change log, undo revision and audit row), and after (notices and push)](/post-images/how-i-built-familyos/pipeline.webp)
 The audit log is hash-chained with a small synchronous SHA-256 inside the core, tested against the FIPS vectors, because the chain has to grow inside the same transaction as the write.

Two build checks keep this honest. `check:registry` refuses any command with a missing permission or a tier looser than its effect. A portability check refuses any Cloudflare or Node import in the core. There are 25 domain modules on that kernel and zero Cloudflare imports in it, which is what makes a self-hosted fallback real rather than aspirational.

## Agents never exceed their person

FamilyOS is its own small OAuth 2.1 authorization server, behind my self-hosted identity provider (passkeys only). Every device and agent gets its own grant I can see and revoke. Whether a grant is still valid is decided in the household object on every request, not in a token cache.

An agent acts as a person, never as itself. It sees what that person sees and nothing more. When one agent hands a request to Alfred, the effective rights are the intersection of three things: the member's role, Alfred's fixed ceiling, and the calling agent's grant. Intersection, never union. An agent can't use Alfred to reach what its own grant lacks.

![Three overlapping circles: the member's role, Alfred's fixed ceiling, and the calling agent's grant. Only the shared center runs](/post-images/how-i-built-familyos/delegation.webp)

Some walls never move. The parents' vault, administration, and security devices (locks, alarms) are outside every agent's reach, mine included.

## I changed my mind on approvals

The first design had agents read-only by default with a confirmation on every risky write. A review pushed back: a person asked constantly stops reading what they approve. So the audit log became the core control, and approval moved to what can't be undone.

Then I lived with passkey confirmations for a few days and went further. Connecting an agent is now the one approval. Changes run in three tiers:

- **A:** reads, and creates that can simply be removed. Runs.
- **B:** edits, moves, soft deletes. Runs, with prior values kept 7 days for an agent's change (24 hours for a person's) and one-step undo.
- **C:** permanent, outward, or financial. Runs, and the person it acts for is told at once.

![Risk tiers A, B and C. A: reads and removable creates. B: edits, moves and soft deletes with undo. C: permanent, outward or financial changes, which run and notify the person at once](/post-images/how-i-built-familyos/tiers.webp)

That's an accepted risk, and it's written down as one (ADR 0045 amends ADR 0027). What stays is everything that needs nobody in the loop: the audit of every call, undo, hard ceilings per grant, flags for unusual volume, and disconnect at any time.

Undo is real because previous values live in a short-lived revision store, separate from the change log. Undo itself is a checked, logged command that refuses to overwrite a later edit.

## Alfred reads mail without acting on it

Alfred is FamilyOS's own agent. It writes a morning note, reorders Today, handles mail that arrives, and answers in the app or over iMessage. Every run acts for exactly one member. There is no Alfred with household-wide reach.

Alfred reads more untrusted text than anything else in the system: every inbound mail, web pages, subscribed calendars. And Alfred has memory. A remembered injection is a persistent one. So the defense is structural, not a better prompt.

![Outside text goes to a tool-less extractor, which returns validated fields to the acting model. The executor marks the run tainted and refuses memory writes, model-chosen search queries, widening visibility, and notices to anyone but the member](/post-images/how-i-built-familyos/alfred.webp)

**A quarantined extractor.** Outside text is read first by a model call with no tools that must answer in a strict schema: dates, amounts, names, a fixed category, a summary of 300 characters at most. The acting model only sees that result, labeled with its source.

**Taint, enforced by the executor.** Once a run has read outside text, it's flagged on the principal. A tainted run can still create (with undo), but it can't write memory, choose a search query, widen who sees an item, or notify anyone but its own person.

**Two AI Gateways.** Extractor calls go through one with injection guardrails on Block. Alfred's own calls go through another. Payload logging is off on both. The guardrails are a layer on top of the structure, never a replacement.

The refusals live in the executor, keyed off a flag. A prompt can be talked out of a rule. The executor can't.

Here's what that looks like when Alfred, after reading a mail, tries to save a memory. Every gate passes until taint, and the executor stops it there.

![The permission gates in order: grant constraint, role, scope and ceiling, visibility, taint, step-up, tier. For Alfred after reading a mail, saving a memory passes the first four and is refused at taint](/post-images/how-i-built-familyos/gates.webp)

Alfred started on open-weight models on Workers AI with zero data retention. Claude is in the menu now through AI Gateway, behind a `ModelPort` so the loop doesn't care. Budgets are per household and per member per day.

## Encryption that knows where it belongs

Sensitive fields, connector credentials, and the vault use AES-256-GCM with envelope encryption. One key-encryption key per environment wraps per-household data keys, one per purpose. I set each KEK myself, straight into my password manager, never through an agent. A Workers secret can't be read back, so the offline copy is what makes backups restorable.

The part I like most is the additional authenticated data. It names the household, purpose, table, column, row, and key id. Copy a ciphertext to another row, column, or household and it fails to decrypt instead of being read as something else. A stolen database without the KEK reads nothing sensitive.

![Key hierarchy: a per-environment key-encryption key wraps per-household data keys for fields, credentials, vault, attachments and blind indexes. Each ciphertext carries a format byte, key id and nonce, and its authenticated data names the household, purpose, table, column, row and key id](/post-images/how-i-built-familyos/keys.webp)

## The server decides, the clients draw

A standing rule: card logic, Alfred logic, and anything dynamic live on the server, so I can change them without an App Store release. Modules declare dashboard cards with a permission and a profile. The server returns which cards a person gets, in order, and each client draws only the ones it knows. A parent and a kid hit the same endpoint and get different screens. (Every screen in this post is redrawn with a made-up family. None of it is mine.)

![Two redrawn FamilyOS Today screens with sample data. The parent profile shows events, dinner, house maintenance and family messages. The kid profile shows jobs left, allowance balance, next event and a reading streak](/post-images/how-i-built-familyos/today.webp)

The e-paper board on the wall takes this all the way. The household object renders the whole 1-bit picture and the ESP32 firmware just shows it. Its key can only read what the whole family sees. Changing the board is a deploy, not a reflash.

CalDAV and CardDAV run inside the household object too, so Apple Calendar and Contacts sync natively. Every write still goes through the same commands.

The same server-first rule shapes how agents connect and how Alfred explains itself. Consent is one choice, and the tool list an agent sees shrinks to match. Alfred's answers keep their provenance (which model, which tools, what got held for a tap) behind one small glyph.

![Two redrawn screens with sample data. Left: the agent consent screen with Read only selected, offering only read tools. Right: an Alfred conversation with its trace expanded, showing three tools run and a delete task held for approval](/post-images/how-i-built-familyos/agents.webp)

## The backup site is my homelab

Every night the homelab pulls a copy home and rebuilds it as a plain SQLite file. I drilled the restore into a self-hosted runner before any real data went in. That's the other half of the zero-Cloudflare-imports rule: if Cloudflare disappeared tomorrow, I'd have the data and a core that doesn't know what a Worker is.

## How it gets built

This is the part I'd have bet against a year ago.

I handed Claude ownership of the plan. I bring ideas, make the calls that change the goal, and do the things only I can do: my identity provider, setting encryption keys. Claude runs everything else. One coordinator in a project chat tracks the work, and one thread per work package designs it, builds it, opens a PR, and ships it.

The guardrails live in the repo, not in anyone's head. `AGENTS.md` sets the rules. `pnpm run check` runs lint, typecheck, the portability check, the registry check, and the unit and Workers-runtime tests, and it must pass. PRs merge themselves on green, staging deploys first, production follows. Kernel, encryption, auth, and MCP authorization work gets a review before anything builds on it, and I run independent black-box reviews against staging every so often.

![The build flow: idea or request, check it against the data model, ADR, branch and PR, pnpm run check, auto-merge, staging, production](/post-images/how-i-built-familyos/process.webp)

Every decision that would be expensive to reverse gets an ADR before code. There are 145 so far. Several were reversed later, and each reversal is its own record that names what it amends. That history is the most useful part of the repo. When a thread proposes something, it has to square it with the data model and the ADRs first. When the code and the docs disagree, the rule is to stop and say so rather than pick one.

When I wrote about [Deckard](/posts/icloud-mcp-server-deckard/), I said the floor on what one person can ship had moved. FamilyOS is what that looks like a few months later. The decisions that needed me were the same kind: where the boundary sits, what an agent is allowed to be, which risks I'll accept and write down. The construction around them stopped being the gating cost. The judgment didn't.

## What's next

FamilyOS is private and built for one family, so there's no repo to link. The patterns are the point: one object per tenant, one command registry for every surface, intersection for delegation, taint in the executor instead of the prompt. If you're putting agents on top of anything sensitive, steal them.
