# Planning a post-quantum migration

**Status on 26 December 2026** · Design work only. No new key type, signature requirement, fork height or mainnet activation. Keep Ethash and the existing wallet recovery procedures. Users do not need to move funds, share secrets or convert a recovery phrase.

## Inventory and scope

| Area | Compatibility to preserve | Evidence needed before rollout |
| --- | --- | --- |
| Release files | Existing [checksum and Notary flow](RELEASING.md) and native platform signatures | Rebuilds agree, independent verifiers reproduce the result, offline signing and key replacement rehearsed |
| Wallets | Existing addresses, local backups, offline restore and account discovery in desktop, extension and mobile | Disposable account recovery across devices, explicit user consent, known behavior for older clients and unavailable signers |
| Transactions | Current [transaction types 0, 1 and 2](SPECIFICATION.md), chain ID, fees and historical blocks | Independent client fixtures for serialization and validation, bounded processing and storage costs on low-end devices |
| Applications | P2P escrow, signed calls, token allowances and external network addresses | Pending trades remain claimable or refundable through expiry. Separate support matrix per external chain and provider |
| Operators | Node sync, archive replay, pool payouts, block explorers and hardware wallets | Mixed-version local network, restart and backup drills, documented rollback before activation |

## Milestones

1. **Start with detached release attestations.** Use public test data and maintained implementations of standardized signatures. Candidate references are [NIST FIPS 204 (ML-DSA)](https://csrc.nist.gov/pubs/fips/204/final) and [NIST FIPS 205 (SLH-DSA)](https://csrc.nist.gov/pubs/fips/205/final). Track upstream errata and library versions. A prototype would add a separate attestation over the same version, source commit and complete checksum list. It must leave the required current checks in place. Record verification outcomes in two independent tools, artifact size and time on supported systems. Keep production credentials offline.
2. **Prototype wallet support locally.** Generate disposable accounts only. Document key storage, backup versioning, recovery on a second device and an understandable signing prompt. Verify with published interoperability fixtures. Measure transaction bytes, memory, latency and fee impact. Publish only aggregate results and public fixtures. Stop if restoration or hardware support is unresolved.
3. **Propose any rule change separately.** A [QIP](qips/qip-template.md) would need to define encoding, fee accounting, opt-in migration, ownership checks, legacy transaction support, treatment of inactive addresses and behavior during reorganizations. Cover pending P2P deposits and refunds explicitly. No operator can move another user's coins as part of the migration.
4. **Follow [governance](GOVERNANCE.md).** Allow at least 30 days of review, 14 days of last call, 60 stable days on testnet and 90 days of mainnet notice. Those minimums total 194 days and do not constitute a launch date. Halt scheduling if compatibility, recovery, independent implementation checks or operator readiness remain unresolved. Publish the outcome before requesting an activation decision.

A release-attestation experiment would cover software distribution only. It would leave the signature rules for QU and every external chain unchanged. No signers, funding or dates are committed by this document.

Related requests are [#279](https://github.com/Lakylife/quinvium/issues/279) and [#281](https://github.com/Lakylife/quinvium/issues/281).
