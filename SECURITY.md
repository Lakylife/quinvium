# Security policy

Quinvium is experimental software. No independent security audit has been done yet; see [docs/SECURITY-MODEL.md](docs/SECURITY-MODEL.md) for what is tested and what the known risks are.

## Reporting a vulnerability

Please **do not** open a public issue for a vulnerability that could put funds or the network at risk.

Use [GitHub private reporting](https://github.com/Lakylife/quinvium/security/advisories/new) in the repository’s **Security** tab. The same address is published at https://quinvium.com/.well-known/security.txt. The following details help maintainers assess a report.

- the affected component (node, consensus, P2P, contracts, wallet, app, miner, bridge, website, Explorer),
- the version or commit,
- steps to reproduce or a proof of concept,
- the impact you expect.

Never submit a seed phrase, private key, wallet file, session token or identifiable trading history. Redact logs, screenshots and account identifiers. Describe the affected versions, the expected behavior and what happened instead. Use local, disposable test data. Reporting a finding does not authorize tests against other people’s accounts or live services.

You will get an answer as soon as possible. Please give a reasonable time to prepare and release a fix before disclosing the issue publicly.

## Scope

In scope: consensus rules and their implementation in `packages/node`, the P2P protocol, JSON-RPC, the system contracts in `packages/contracts`, the wallets (`packages/extension`, `packages/desktop`), the miner and the bridge validators; the website quinvium.com (`packages/website`), the Explorer on explorer.quinvium.com and testnet.quinvium.com (`packages/explorer`, including the P2P exchange page) and the public RPC endpoints rpc.quinvium.com and rpc1.quinvium.com.

Out of scope: the 51 % attack inherent to proof-of-work (see the security model), reports about third-party services, issues that require a compromised computer, denial of service by traffic volume, and output of automated scanners or missing best-practice headers without a working attack.

## Private review and rewards

For mobile, browser or release tooling concerns, use the same private channel and identify the application and platform. Maintainers can clarify the scope privately. The [proposed review and rewards plan](docs/SECURITY-REVIEW-PLAN.md) is a draft for discussion. It creates no authorization, payment commitment or response deadline.

## Supported versions

Only the latest release receives fixes. On mainnet, remote updates of the desktop app are switched off; new versions are published on https://quinvium.com/download/ and in GitHub Releases with SHA-256 checksums.

To verify release files, see the [release checks](docs/RELEASING.md). A matching checksum confirms the bytes match the listed digest. Publisher identity, independent rebuilding and the on-chain release record are separate checks.
