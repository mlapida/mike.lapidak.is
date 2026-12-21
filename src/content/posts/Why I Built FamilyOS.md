---
type: post
status: published
title: "Why I Built FamilyOS"
description: "Part 1 of a series. Family data is shared, semi-structured and scattered across apps and agents. Here's the problem, and the data model I built to hold it."
publish_date: 2026-12-21
feature_image: /post-images/why-i-built-familyos/feature.jpg
slug: why-i-built-familyos
author: Mike Lapidakis
word_count: 1558
tags:
  - project
  - ai
  - development
  - claude
---

It started with calendars. The kids' sports, my travel, chores. Each one was shared with my family in its own specific way, and together they made a mess. Then contacts, which had the same problem. I wanted my agents to see all of it and manage some of it, and I wanted Hana and the boys to see it without digging.

I tried to set Hana up properly first. A shared family calendar in iCloud, a Notion team, a shared travel tool, a shared file host. It got painful fast, because I'd need a whole doc just to point her at all the random things sitting in different places, plus hours of config. Every one of them wanted its own subscription, priced for a company and overkill for a family of four.

So I built FamilyOS. The first idea was yet another shared family calendar app. Then I started attaching memories for agents to events and people, and the idea shifted. What I have now is an app that holds our family's shared memory, for each of us and for whichever agent each of us uses.

This is the first post in a series, and it covers the problem and the data model. Later posts get into the agent connection, kids mode, design and the native apps, and Alfred, the agent built into FamilyOS.

## Family data is different

Most of the apps I tried were built for one person or for a team at work, and a family is neither.

Sharing is uneven. The Saturday game is for everyone. Home repair costs are for Hana and me. One of the boys' dentist visits goes on the family calendar, but only the two of us and that son should see it. My to-dos are mine until I share one.

Even names change with who's asking: one contact card can be Mom to one of us and Grandma to the kids.

Our dentist is a person, an office and a visit every six months. My calendar knew about the visit and my contacts knew about the person, but nothing knew they were connected.

A lot of it also expires. The school, the team and the dentist are true for a season, and then they're history I still want to look up.

And all of it was spread across a calendar, a notes app, a travel app and a file host, with half a dozen agents each holding their own slice.

![Before: four apps set up by hand and three agents each keeping their own memory. After: one FamilyOS store that apps and agents all read through the same rules.](/post-images/why-i-built-familyos/before-after.svg)

Before and after. On the left, every app and agent holds a slice. On the right, they all read from one place.

## What I tried first

Notion got the closest. I set up a Family HQ teamspace and pointed my agents at it as shared memory, and it grew to 144 memory pages. It had no real structure, it cost money every month, and I was the one keeping it tidy. When Hana logged in, she was lost at first.

It also hid who did what. Every page listed me as the author, because every agent wrote through my connection. To find out which agent wrote something, I had to dig through the page history.

House maintenance was the worst of it. Keeping it in Notion meant writing detailed instructions for my agents on how to use the pages. It was hit or miss.

With travel, I'd plan a trip in one app, then have an agent read the plan and try to normalize it for the family calendar. Every change meant doing it again.

Earlier this year I built [Deckard](https://mike.lapidak.is/posts/icloud-mcp-server-deckard/) so my agents could reach iCloud mail and calendar with scoped access. That got them in, but an agent could read an event and still have no idea which kid it was for.

## Lock-in

Lock-in worried me more than any of that. Agents get more valuable the more you use them, because every conversation builds up memory for that agent: who our dentist is, how I like the week laid out. That memory lives with the agent.

If I switch, I start over. If I use Duet and Hana uses Muse, our agents end up with two different pictures of our family, and neither is complete. I wanted the memory to live with the family, and the agents to read from it.

## The decision the rest follows from

FamilyOS keeps the family's data in one place we own. We use it through apps and agents use it through an MCP endpoint, and both hit the same permission checks. In the design doc I described it as one thing with two faces, one human readable and the other agent readable.

![Web, iPhone and Mac apps, calendar feeds and agents all pass through one edge layer into one database per household (one household today), where every action is a registered command with a permission check, an audit log and undo. Files, a directory and sealed nightly backups sit beside it, with a copy pulled home.](/post-images/why-i-built-familyos/architecture.svg)

Apps and agents take one path in, through the command list and its permission checks, to one database per household. Today there's one household.

Each household gets its own database. Today there's one household, ours, but I didn't want a family ID column on a shared table, where one missed WHERE clause leaks one family's calendar into another's. With a database per household, there's nothing else in there to leak.

Every action is a registered command. I define it once, with the permission it needs, and the web app, the iPhone and Mac apps, the REST API and the MCP server all pick it up. When the family asks for something new, it shows up everywhere at once.

The core code doesn't know where it's hosted. Nothing in it imports from the platform, and the build fails if it tries. A sealed backup comes home every night, so I could run the whole thing from my homelab if I had to.

Anything from outside is a guest. An imported contact or a synced trip keeps a record of where it came from, and its text is treated as data, never as instructions. I learned that one building Deckard.

## People, places and things

The ontology is the piece I'm happiest with. FamilyOS has 58 types: people, places, things we own, events, trips, chores, recipes, bills. The links between them are what turn that into a family graph.

![A small piece of a family graph with made-up names: a dentist linked provider_for our younger son and works_at an office, a checkup event held at that office, our son attends a school and takes part in soccer practice, which a coach coaches, and a note attached to the school.](/post-images/why-i-built-familyos/family-graph.svg)

A small piece of a family graph, with made-up names.

There are 10 link types, and each one has a direction and dates. A contact is `provider_for` a family member, with a specialty. One of the boys `attends` a school, with a grade. A coach is `coach_of` a team. A camper is `kept_at` a storage lot. A task is `about` the furnace.

Our dentist is a contact linked `provider_for` one of the boys, with the specialty "dentist", and nothing more special than that. When an agent is asked when the next dentist visit is, it follows the links instead of guessing from text.

The dates take care of the facts that expire. When the team changes, the old link gets an end date instead of being overwritten, so I can still ask who coached him last spring.

Times get similar treatment. A 3 PM appointment in Chicago is stored as 3 PM plus the Chicago time zone, and the UTC time is worked out from that. If daylight saving rules change, it's still 3 PM in Chicago. A lot of our calendar is my travel, so I needed that.

## Memory

Each person, place and thing can have memory attached. The rule I settled on is that anything with a field goes in the field, so a birthday is a date on a contact card and never a sentence in a note. A short line that should shape every answer, like "I like short answers", is a memory. Longer detail about one subject, like the furnace's quirks or what we'd change on the next road trip, goes on that subject's notes page.

Agents search all of it at once, by meaning, across people, places and things. When an agent connects, FamilyOS also hands it a set of skills for reading the family and filing things. Duet, Muse and Alfred all get those skills, so they file things where the others will look.

## Who sees what

Security and privacy get their own post. Two pieces are part of the data model, so they're here.

![Each item says who sees it: everyone, parents, just me, or chosen people. Each field says how carefully it is handled: standard, sensitive, security, or vault. An agent reads as the person it works for.](/post-images/why-i-built-familyos/visibility.svg)

Who sees an item, and how carefully each field is handled.

Each item has a visibility: everyone in the house, the parents, just the owner, or specific people. Each field has a sensitivity tier: standard, sensitive, security or vault. A trip's booking code is sensitive. The garage door is security. Finances are vault, which means parents only, a fresh passkey to open it, and no agents at all.

An agent always reads as the person it's working for. If it's working for one of the boys, it sees what he sees. Anything he can't see is just missing from the results, so the agent doesn't know it's there.

## Where it stands

The first commit was November 28. Three and a half weeks later the whole family is signed in. Calendar, contacts, trips, chores, meals and house maintenance all live in FamilyOS, and the Notion HQ and the travel app are on the way out.

I didn't expect the pace. There's a feedback button in the app, so anyone in the family can ask for a feature or report a bug. A Claude project takes those requests, sorts and prioritizes them, and builds them. I step in on the decisions that need me, and I don't have to babysit the agent writing the code. There are 162 design decision records so far.

## Next

The next post covers the agent connection: how my agent and Hana's can both connect to the family, and why an agent should never get more access than the person it works for.
