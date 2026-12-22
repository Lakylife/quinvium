# Quinvium announcer

Posts important mainnet events to the official channels [t.me/Quinvium](https://t.me/Quinvium) and [x.com/Quinvium](https://x.com/Quinvium). It reads only the public JSON-RPC and has no access to any wallet.

| Event | Telegram | X |
| --- | --- | --- |
| Daily summary once a day after 12:00 UTC: blocks, mined QU, hashrate, active miners, transactions | yes | yes |
| Height milestones: 10k, 25k, 50k, 100k, 250k, 500k, 750k, 1M, then every million | yes | yes |
| Hashrate record: at least 20 % above the previous one, at most once a week | yes | yes |
| Halving: 30, 7 and 1 day before, and when it happens | yes | yes |
| New release on GitHub | yes | yes |
| No new block for 10 minutes, and when blocks resume | yes | no |
| New mining pool | yes | no |

## No spam

- Every event is posted once. The state file remembers what was sent; the first run only records the current situation and announces no history.
- Limits: X at most 2 posts a day and 50 a month (within the X API free tier), Telegram at most 20 messages a day. When the X budget is tight, the more important event wins (halving, release, milestone, record, summary).
- If the RPC is unreachable the announcer stays silent and does not catch up later. A failed post is retried; an outage warning expires after 30 minutes.

## Community gatekeeper

The same bot can guard the entrance of the private group "Quinvium Community". It is off unless `COMMUNITY_CHAT_ID` is set to the group's Bot API id (for example `-1005888614238`).

1. Someone opens the group's invite link and sends a join request.
2. The bot sends them the rules in a private message with the button "✅ I have read and agree to the rules" (the text is `COMMUNITY_RULES` in [`src/gatekeeper.js`](src/gatekeeper.js)).
3. When they press it, the bot approves the join request and replaces the message with a welcome. An expired request or an existing member gets a short answer instead.
4. `/start` in a private chat with the bot explains that joining works through the invite link from [@Quinvium](https://t.me/Quinvium) or quinvium.com.

Setup in Telegram:

- Add the bot to the group as an administrator with only the right **Invite users via link** (that right is what allows approving join requests).
- Edit the group's invite link and turn on **Request admin approval**. Share only that link.

### Posts in the group's topics

With `COMMUNITY_CHAT_ID` set, every Telegram post goes to the group instead of the channel, each into its topic. The channel [@Quinvium](https://t.me/Quinvium) then gets nothing from the bot (its pinned join post is kept by hand); `TELEGRAM_ANNOUNCE_TO=channel` switches back. X is unchanged. The limits stay: at most 5 messages an hour and 20 a day, urgent warnings first, small events in a digest every 6 hours.

| Topic key | Topic in the group | What the bot posts there |
| --- | --- | --- |
| `announcements` | 📢 ANNOUNCEMENTS | Releases, halvings, height milestones, hashrate records, the daily summary, block outage and recovery, deep reorganisation, changed website or Explorer files |
| `nodes` | 🖥️ Nodes & RPC | A node on another branch and the all-clear, node count milestones (5, 10, 25, 50, 100, 250, 500, 1000 verified nodes) |
| `mining` | 📡 Mining feed | New miners, new pools, hashrate swings, a miner with over half of the work, the weekly new-miner count, the 6-hour digest |
| `general` | 💬 GENERAL CHAT | Only the welcome for new members |

The bot never posts in 📌 RULES & LINKS. To link a topic, an admin writes `/topic announcements` (or `nodes`, `mining`, `general`, `p2p`, `help`) inside that topic; `/topic` alone lists the links. Until a key is linked its posts go to the group's General chat. The links are kept in `gatekeeper.json`; `COMMUNITY_TOPICS=announcements=2,mining=4` can set them by hand.

New members: after the bot approves someone, it welcomes them in 💬 GENERAL CHAT by @username (or first name). Everyone approved within 10 minutes shares one welcome message. The bot deletes Telegram's "X joined the group" messages.

Rights in the group: **Invite users via link** (approving), **Delete messages** (the "joined" messages and link moderation), **Ban users** (muting repeated link spammers), **Pin messages** and **Manage topics**. 📢 ANNOUNCEMENTS is a closed topic; without "Manage topics" Telegram refuses the post with `TOPIC_CLOSED`, which the log names.

### P2P market feed

Every new offer on the P2P market (selling or buying QU) and every completed trade goes to its own topic, linked by an admin with `/topic p2p` inside it (best a closed topic such as 💱 P2P MARKET, so it stays a clean feed). Until that topic is linked nothing is posted, not even in General chat. The bot reads the `OfferPosted` and `TradeFilled` logs of P2PExchange (`0x0e6C…1AeE`) every round through `aether_contractLogs`; the first round only remembers the history.

- Only pairs the Explorer trades (USDT on BNB Chain, `PAIRS` in `src/p2p.js`) are posted, so an offer for a token that merely calls itself USDT is never advertised.
- Its own budget, apart from the announcements (which keep their 5 an hour and 20 a day): the first event goes out at once, events within the next 15 minutes go out together as one "P2P market update", and at most 30 P2P messages a day; above that they wait for the next day.
- Offers are posted without a link to a web page: people trade in the desktop app and the mobile wallet. A completed trade links its transaction in the Explorer.
- Every offer post reminds that trades settle by atomic swap and nobody should send coins to anyone directly.
- `P2P_EXCHANGE=<address>` reads another exchange, `P2P_EXCHANGE=off` turns the feed off.

### Link moderation (rule 2)

In the group the bot deletes a member's message (also when a link is added later by editing it) that has:

- a link outside the official sites: `quinvium.com` and its subdomains (explorer, pool, rpc …), `github.com/Lakylife/quinvium`, `x.com/Quinvium`. Hidden links behind words and URL buttons of inline bots count too;
- a Telegram link to another chat, including invite links (`t.me/+…`, `t.me/joinchat/…`). Fine are `t.me/Quinvium`, `t.me/quinviumbot` and links to messages of this group (`t.me/c/…`);
- a forward from another channel or group (forwards from @Quinvium and from people are fine; their links are checked as usual).

It then posts a short notice in the same topic ("your message was removed … Official links are in 📌 RULES & LINKS"), which it deletes again after about a minute; one notice per member per 10 minutes. After 3 removals within 24 hours the member is muted for 24 hours. Admins (from `getChatAdministrators`, read every 10 minutes), anonymous admins and posts of the linked channel are never touched; when the admin list cannot be read, nothing is deleted. A deleted message is never answered by the assistant. The log shows the user ID and the topic, never the text or the link.

- `COMMUNITY_ALLOWED_LINKS=example.org,github.com/someone/repo` allows more sites (a host with its subdomains, or a host with a path).
- `COMMUNITY_MODERATION=off` turns it off.
- Rights: **Delete messages** and **Ban users** (for the mute). Edited messages arrive only when the webhook lists `edited_message` (step 6 below).

### Scam guard (Telegram and Discord)

One list in `src/scam.js` is used in the Telegram group and on the Discord server, so a trick blocked in one place is blocked in the other. Look-alike letters (Cyrillic `е`, `і` …) and invisible characters are folded first.

- **Ban at once** (message deleted, author banned with their messages): a link to a free host, a tunnel or a link shortener (`unaux.com`, `rf.gd`, `netlify.app`, `bit.ly` … see `BAD_HOSTS`) or to a bare IP address; a request for a seed phrase or a private key (a warning such as "never share your seed phrase" is fine); a scam phrase ("free mint", "claim your airdrop", "connect your wallet", "open a ticket", "DM me" … see `SCAM_PHRASES`) together with a hidden link or a link to another site.
- **Delete** (with the usual notice and strike in Telegram, a one-hour timeout on Discord): a scam phrase alone, a hidden link to another site, or a name that pretends to be staff ("Support", "Admin", "Community-info", "OpenSea" …) with a link.
- Admins and moderators are never checked.

On Discord the guard runs every minute without a gateway connection (`src/discord-guard.js`): one request lists the channels with their last message and only channels with something new are read; Discord's own AutoMod blocks the same phrases instantly, the guard bans and catches what gets past it. It needs `DISCORD_GUILD_ID` (in `wrangler.toml`) and `DISCORD_BOT_TOKEN`, the bot in the server with View Channels, Read Message History, Manage Messages, Ban Members and Timeout Members and its role above the member roles, and **Message Content Intent** on (Developer Portal → Bot), otherwise Discord sends the messages empty.

### Community assistant (AI answers)

With `ANTHROPIC_API_KEY` set, the bot answers questions with Claude Haiku 5.5 (`claude-haiku-5-5`, effort low):

- **When:** in the group, a message that mentions @quinviumbot or replies to one of its messages (a bare `@quinviumbot` written as a reply to a member's message answers that message, so an admin can hand a question to the bot); in private, any message from a member of the group (others get the join instructions). Never in the topics linked as `announcements`, `mining` or `rules` (`/topic rules` in 📌 RULES & LINKS), never to bots or `/commands`.
- **Handing a question over:** a bare `@quinviumbot` written as a reply to a member's message answers that message, as a reply under it, so the member sees the answer. An admin can add a short note (`Kobold Pool @quinviumbot` as a reply to a member's question): the bot then answers the member, in the member's language, and builds on the note. From a member, words with the mention stay that member's own question.
- **Anonymous admins:** an admin who posts anonymously (as the group, signed with their title) can call the bot like anyone else. Telegram sends such messages from the bot account @GroupAnonymousBot with the group as the sender; the assistant otherwise ignores bots. They never get auto-answers, and they share the 30-an-hour guard of 🆘 HELP & SUPPORT.
- **Edits:** a message edited within an hour of sending so that it now mentions @quinviumbot is answered once. Other edits are never answered, and the bot never answers one message twice (the IDs of the last 300 answered messages are kept in `gatekeeper.json`), also when Telegram delivers an update again.
- **A bare `@quinviumbot`** (nothing else in the message, not a reply) reads the last messages of that topic (at most 15 from the last 3 hours, each cut to 500 characters) and answers, in one reply, the open questions about Quinvium that nobody has answered yet, naming each person; when nothing needs an answer it says so in one line. The bot keeps these messages only in memory, per topic, never in a file or the log, so after a restart it starts with an empty list (it then says it has not seen any messages). Its own answers are in the list, so it does not answer the same thing twice.
- **🆘 HELP & SUPPORT:** an admin writes `/topic help` inside that topic once. From then on the bot answers every message a member posts there, whatever its wording, as a reply in the topic: no question or QU word needed, no per-topic cooldown and no skipping (thanks or a greeting get one short line, and it never tells them to ask in the topic they are already in). Admins are not answered there (they help people themselves; a mention of @quinviumbot still works for them), nor bots or `/commands`. Up to 30 answers per member an hour there (5 elsewhere) and the daily limit apply; over a limit the bot simply stays silent and never tells the member. Independent of `ASSISTANT_AUTO`.
- **Auto-answers** (`ASSISTANT_AUTO=on`, the default; `off` turns them off): in the group it also answers a member's message that nobody addressed to it when the message looks like a question (a `?`, also the full-width `？` of Chinese and Japanese, or it starts with what, how, is, can, where, …) **and** is about QU or Quinvium (it names QU, QU coins or Quinvium, or combines a mining, pool, wallet or node word with coin, token or chain). Price, listing or exchange words alone never trigger it. Never for admins, bots, `/commands`, messages that already mention or reply to the bot (they get the normal answer, never two), or in the closed topics linked as `announcements`, `mining`, `welcome` or `rules`. At most one auto-answer attempt per topic a minute. The model may skip when the message is not a real question about Quinvium or is already answered; the bot then stays silent. Auto-answers send no limit or error notices; a skipped request still counts against the daily cap.
- **What it knows:** [`assistant/FAQ.md`](assistant/FAQ.md) (quick facts of the current release and troubleshooting steps, which win over older docs), then the project documentation itself: README, the guides in `docs/` and the newest four CHANGELOG sections (`DOCS` in `src/assistant.js`; the Worker bundles the same files). Plus live numbers from the announcer's last snapshot (height, hashrate, supply, 24-hour blocks and miners, reward, next halving, latest release). It never calls the RPC per question. Update the FAQ with each release, and redeploy (or restart) after a change to the FAQ or the docs.
- **Only the reply is posted:** the model answers in JSON through structured outputs (`{"skip": bool, "reply": string}`), and the bot posts only `reply`. A reply that is not that shape is never posted (the log says "unreadable reply"); a member who asked gets the error notice instead.
- **Rules in its prompt:** short answers in the asker's language, no price predictions or financial advice, never asks for seed phrases, keys or coins, says when it does not know and points to 🆘 HELP & SUPPORT or GitHub, never claims to be a person or an admin.
- **Cost guards:** the rules, FAQ and docs are a frozen, cached system prompt (about 50,000 tokens: about $0.0005 per answer read from the cache at $0.01 per million tokens, and about $0.006 to write the cache again after 5 quiet minutes); no chat history, only the question and the message it replies to, each cut to 1,500 characters; at most 5 answers per user per hour (30 in 🆘 HELP & SUPPORT) and `ASSISTANT_DAILY_LIMIT` (default 150) a day, kept in `assistant.json` next to the state file. Every answer logs its token counts and estimated USD, and the day's total; never the texts. Set a monthly spend limit in the Anthropic console as well.
- **Estimated cost** (Haiku 5.5: $0.10 per million input tokens, $0.50 output, $0.01 cached reads, $0.125 cache writes): about $0.0003 per answer when the cache is warm, about $0.0007 when it is cold (first answer after 5 quiet minutes); roughly $0.30 to $0.70 per 1,000 answers, so the default cap costs at most about $0.11 a day.
- Its replies do not count against the channel limits above.

The SDK is a dependency of this package only: on the server run `npm ci --omit=dev` in `packages/announcer` once.

How it runs: a long poll of `getUpdates` (`message`, `edited_message`, `callback_query`, `chat_join_request`) beside the announcement loop. The update offset is saved in `gatekeeper.json` next to the state file (or `GATEKEEPER_STATE`), so a restart handles nothing twice. If the bot has a webhook, the gatekeeper says so in the log and stays off; it never deletes or sets a webhook. Its private messages do not count against the channel limits above. Repeated presses or `/start` within 5 seconds are ignored. The log shows user IDs only, never message texts or the token.

## Discord mirror

Every post that goes to a Telegram topic is also posted to the matching channel of the community Discord server. It uses Discord channel webhooks: no bot account, no permanent connection, nothing paid. A webhook can only post into its one channel.

| Topic key | Discord channel | Secret with the webhook URL |
| --- | --- | --- |
| `announcements` | #announcements | `DISCORD_WEBHOOK_ANNOUNCEMENTS` |
| `nodes` | #nodes-rpc | `DISCORD_WEBHOOK_NODES` |
| `mining` | #mining-feed (read-only) | `DISCORD_WEBHOOK_MINING` |
| `p2p` | #p2p-market | `DISCORD_WEBHOOK_P2P` |

- A topic without a webhook gets nothing; with none set, Discord is off. Welcomes stay in Telegram.
- Discord gets exactly what Telegram got, at the same time, within the same limits (digests included). A failed Discord post is logged and not retried, so nothing is ever posted twice.
- Mentions are off (a post never pings `@everyone` or a role) and link previews are suppressed.

Setup: in Discord, open the channel's settings → Integrations → Webhooks → New Webhook, name it "Quinvium Bot", copy its URL, then `npx wrangler secret put DISCORD_WEBHOOK_MINING` (and the others) in this folder. The URL contains the webhook's token: never put it in a file or a message.

### Admin posts (/announce)

An admin of the community group can post their own announcement through the bot: send the bot a private message that starts with `/announce`.

- Text: `/announce Quinvium 2.19.0 is out!` is posted as a message in 📢 ANNOUNCEMENTS (without the command).
- Picture: send the picture (as a photo, or as a file to keep the full size) with a caption that starts with `/announce`. The picture and the caption are posted together. Telegram allows at most 1024 characters in a caption.
- With `DISCORD_WEBHOOK_ANNOUNCEMENTS` set, the same text and picture go to Discord #announcements.
- The bot answers with ✅ when it posted, or with the reason it did not. Plain text only (no bold or links formatting). `/announce` alone shows a short help.
- Only admins of the group (checked with `getChatMember`) can use it; anyone else gets no answer. Admin posts do not count against the daily limits above.

### Slash commands (/ask, /stats, /links)

The Worker also answers three slash commands on the Discord server. Discord sends every use to `POST /discord` (the application's Interactions Endpoint), signed with the application's key; there is no gateway connection and nothing paid.

- `/ask question` answers with the same assistant as `@quinviumbot` (same knowledge, same per-user and daily limits, one shared `assistant.json`); the reply quotes the question so everybody sees what was asked. Without `ANTHROPIC_API_KEY` it says the assistant is not available.
- `/stats` shows the live network numbers from the announcer's last snapshot.
- `/links` lists the official links.
- Replies never ping anybody and do not unfold links. The commands work only in servers, not in DMs.

Setup (once): in the [Discord Developer Portal](https://discord.com/developers/applications) create an application named "Quinvium Bot", then in this folder `npx wrangler secret put` each of `DISCORD_APPLICATION_ID` and `DISCORD_PUBLIC_KEY` (General Information) and `DISCORD_BOT_TOKEN` (Bot → Reset Token; used only to register the commands), and deploy. Then set Interactions Endpoint URL to `https://<worker>/discord` (Discord checks it when you save), and add the application to the server through Installation → Guild Install with the `applications.commands` scope. The Worker registers the commands by itself within a minute after a deploy, and again only when they change.

## Running

```bash
node packages/announcer/src/main.js --once --dry-run   # print what would be posted now
node packages/announcer/src/main.js                     # run every 60 s
```

Settings come from environment variables: `QUINVIUM_RPC` (default `https://rpc.quinvium.com`), `ANNOUNCER_STATE` (state file), `ANNOUNCER_INTERVAL` (seconds) and the keys in [`announcer.env.example`](announcer.env.example). On a server use [`ops/systemd/quinvium-announcer.service`](../../ops/systemd/quinvium-announcer.service).

The keys belong only in `/etc/quinvium/announcer.env` on the server, readable by root only. They are never logged.

## Running as a Cloudflare Worker (no server)

The same code runs as a Cloudflare Worker on the free plan (`src/worker.js`, `wrangler.toml`):

- A Cron Trigger runs one announcer round every minute and sends a waiting welcome.
- Telegram delivers the bot's updates to `POST /telegram` (a webhook with a secret token) instead of long polling, so join requests, `/topic` and the assistant work as on a server.
- Everything runs in one Durable Object, one request at a time. The state files (`state.json`, `gatekeeper.json`, `assistant.json`) live in its storage.
- The snapshot is read from `QUINVIUM_RPC` when it is set, otherwise from the community node with the highest block in `nodes.json`.

Never run the server version and the Worker at the same time: both would post every event.

1. Install and log in (from `packages/announcer`): `npm ci && npx wrangler login`.
2. Secrets: `npx wrangler secret put TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` (any long random string, letters and digits), `ADMIN_TOKEN` (another one), and optionally `ANTHROPIC_API_KEY`, `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET`. Other settings from `announcer.env` go to `[vars]` in `wrangler.toml`. While our server is up, set `QUINVIUM_RPC = "https://rpc.quinvium.com"` there; remove it once it is gone.
3. Stop the server version: `systemctl disable --now quinvium-announcer`.
4. `npx wrangler deploy`. It prints the Worker's address, for example `https://quinvium-announcer.NAME.workers.dev`.
5. Move the state, so nothing is announced twice and the topic links stay (the Worker URL and `ADMIN_TOKEN` as above):
   ```bash
   ssh root@72.61.21.209 'cd /var/lib/quinvium-announcer && node -e "const f=require(\"fs\");const o={};for(const n of [\"state.json\",\"gatekeeper.json\",\"assistant.json\"])try{o[n]=f.readFileSync(n,\"utf8\")}catch{};console.log(JSON.stringify(o))"' \
     | curl -s -X POST "$WORKER/admin/import" -H "Authorization: Bearer $ADMIN_TOKEN" -H 'content-type: application/json' --data-binary @-
   ```
6. Point Telegram at the Worker: `curl -s "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" -d url="$WORKER/telegram" -d secret_token="$TELEGRAM_WEBHOOK_SECRET" -d 'allowed_updates=["message","edited_message","callback_query","chat_join_request"]'`.
7. Check: `curl -s "$WORKER/admin/status" -H "Authorization: Bearer $ADMIN_TOKEN"` shows the node in use and the stored files; `npx wrangler tail` shows the log.

Back to the server version: `deleteWebhook` in Telegram, then start the service again.
