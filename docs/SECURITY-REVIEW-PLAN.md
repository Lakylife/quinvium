# Proposed independent review and reward program

**Draft for maintainer review.** Current reporting rules remain in [SECURITY.md](../SECURITY.md).
No audit, bounty funding, safe harbor or service level is implied by this plan.

## Commissioning an independent review

Each engagement should identify the independent reviewer, potential conflicts, the reviewed commit, build versions, network and deployed contract addresses. Compare deployed and reviewed versions before applying findings. Supply disposable test wallets and a local test network. Keep reports private until fixes are available.

| Suggested order | Scope | Deliverables |
| --- | --- | --- |
| 1 | P2P exchange, escrow, refunds, signing prompts, desktop, extension and mobile wallets | Document expected trade states and recovery paths, verify key handling and permissions, record differences between clients |
| 2 | Consensus, node, peer protocol, bridge validators and system contracts | Compare implementation to the specification, document trust assumptions, operator responsibilities and recovery procedures |
| 3 | Release provenance, updates, browser and public interfaces | Trace each artifact to a tag, verify approval and revocation procedures, review reproducibility evidence and user notices |

For each finding record an owner, impact, affected versions, decision, fix commit and regression test. Ask the reviewer to retest the fixed version. Publish a redacted report with scope and exclusions, outstanding risks, retest status and links to the released fixes. Critical fixes affecting consensus still follow [governance](GOVERNANCE.md).

## Decisions before offering rewards

- Nominate a private intake owner and a backup. Confirm that GitHub private reporting works before announcing a program.
- Agree the eligible versions, components and environments. Consider explicitly adding mobile, browser and release tooling. Restrict reproduction to isolated environments and synthetic accounts. Exclude live traffic disruption, third-party systems, real balances and personal data.
- Approve a budget, maximum award, eligibility conditions, handling of duplicates, payment process and legal terms before inviting submissions. No award amounts or payment obligations are set here.
- Consider a two-business-day acknowledgement and an initial status within seven days only after staffing is confirmed. Escalate credible reports of active loss immediately to the designated maintainer. Coordinate disclosure and ask before crediting a reporter.

## Proposed private triage record

Record the submission date, component, commit, version, impact, synthetic reproduction details, assigned owner, next update, verification outcome and disclosure decision. Never retain recovery material or unnecessary personal data. Track time to acknowledge and remediate by severity, alongside reopened cases. Public summaries should use aggregate counts and exclude unresolved technical details.
