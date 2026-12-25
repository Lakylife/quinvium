# Quinvium Compute · local Blender pilot

A buyer requests a still image. A provider quotes a whole number of simulated QU. After explicit approval, Blender renders a gold coin with the Quinvium mark, enamel, lettering and a milled edge. The buyer checks the PNG and either accepts delivery or opens a dispute.

This is a local demonstration. One operator plays both roles. Every record says `LOCAL_SIMULATION` and every receipt records zero QU paid. There is no wallet, network listener, RPC, payment, deposit, escrow, mining or on-chain execution. No private credentials or third-party renderer are needed.

## Run one job

Use Node.js 24 and a trusted checkout. The renderer expects Blender 4.x at `/Applications/Blender.app/Contents/MacOS/Blender` on macOS or `/usr/bin/blender` on Linux. Use a new local job directory outside the repository. From the repository root in Bash or Zsh, run the commands below.

```sh
tool=packages/compute/compute.mjs
job="$(mktemp -d)/coin"

node "$tool" request "$job" draft
node "$tool" quote "$job" 4
node "$tool" approve "$job" 4 SIMULATE
node "$tool" render "$job"
node "$tool" verify "$job"
```

- `draft` is 512 × 288 pixels at 10 samples, `studio` is 1280 × 720 at 48, and `full` is 1920 × 1080 at 96. Each job renders one frame using CPU Cycles.
- Quotes accept digits representing 1 to 999999 whole simulated QU. Fractions, exponents, signs and leading zeros are rejected. The buyer must repeat the exact quote and type `SIMULATE`. No conversion to a blockchain transaction exists.
- Check `image.png` in the job directory before accepting it. Verify the subject and quality visually. Copy the full SHA-256 printed by `verify` into `DIGEST` below.

```sh
DIGEST='replace-with-the-reviewed-64-character-digest'
node "$tool" accept "$job" "$DIGEST"
node "$tool" status "$job"
```

The terminal record is `receipt.json`. A second acceptance fails. The pilot never pays or refunds anything.

## Dispute a delivery

Before acceptance, run one of the following instead of `accept`. A dispute blocks normal acceptance. Choose `quality`, `missing` or `integrity` as the reason.

```sh
node "$tool" dispute "$job" quality
node "$tool" status "$job"
node "$tool" resolve "$job" cancel
```

For a reviewed image that meets the request, use `resolve "$job" accept "$DIGEST"` in place of cancellation. Acceptance always checks the delivered bytes, even after a dispute. A missing or changed file can still be disputed and cancelled. A new job is required for another attempt after a final receipt.

## Boundaries and recovery

- The CLI only runs the bundled `coin.py` with factory startup and automatic script execution disabled. The script reads numeric polygons from the repository’s fixed logo and a preset from `profiles.json`. Jobs cannot supply a scene, blend file, renderer, script, camera, texture, shell command or external URL. Use only a trusted checkout and job directory. This is not a sandbox for untrusted authors or inputs.
- A job binds the scene, preset table and logo content. A change to those inputs before rendering requires a new job. Each stage references the preceding record by SHA-256. These records detect accidental mismatches. Anyone with local write access could rewrite them. They provide no authenticated identity, neutral arbitration or proof of computation.
- Verification checks file size, PNG signature, RGB8 dimensions, chunk checksums, final marker and exact delivery hash. It cannot establish artistic quality, accurate sample count or who rendered the image. Blender versions and CPUs may produce different pixels.
- Rendering runs for up to 30 minutes. On ordinary failure the job stays approved and the temporary render directory is removed. Retry `render` after fixing Blender. A crashed process may leave a `.busy` directory or incomplete output. Confirm no worker is active and preserve the original job for inspection before starting a fresh request.

## Tests

```sh
node --test packages/compute/compute.test.mjs
QU_COMPUTE_RENDER=1 node --test packages/compute/compute.test.mjs
```

The first command uses local PNG fixtures and skips the Blender integration test. The second runs a real draft render in a disposable folder and verifies the result before simulated acceptance. The read-only [compute workflow](../../.github/workflows/compute.yml) runs fixture tests and a Blender 4.x CPU rendering test on relevant pull requests and manual runs. The rendering job uses the Ubuntu 24.04 package. There is no artifact publication.
