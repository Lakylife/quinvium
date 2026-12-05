# Moving the Quinvium Pool server

The pool server needs a public IP: miners connect to Stratum on TCP 4444, which no tunnel can carry for them.
These scripts move it from the old VPS to any small Ubuntu 24.04 server, for example the always-free
Google Cloud e2-micro (1 shared vCPU, 1 GB memory, 30 GB disk, external IP included; regions us-west1, us-central1, us-east1).

Miners keep `stratum+tcp://pool.quinvium.com:4444` and the app keeps `https://pool.quinvium.com`: only the DNS record changes.
The pool contract, its gas account (`pool.key`) and every miner's balance stay the same.

## 1. Create the server

Google Cloud console → Compute Engine → Create instance:

- Region `us-east1`, machine type `e2-micro`, boot disk Ubuntu 24.04 LTS, 30 GB standard persistent disk.
- Firewall: allow HTTP and HTTPS. Then VPC network → Firewall → Create rule: ingress, targets all instances,
  source `0.0.0.0/0`, TCP `4444,30534`.
- Add your SSH public key (Security → Manage access), or use the console's SSH button.

## 2. Prepare it (about 15 minutes, then the chain downloads for some hours)

```bash
curl -fsSL https://raw.githubusercontent.com/Lakylife/quinvium/main/ops/pool-server/setup.sh | sudo bash
journalctl -fu quinvium-pool-sync
```

The node runs pruned (`--prune`), so the data stays small. The pool unit stays off: there is no pool key yet.

## 3. Move the pool (a few minutes without a pool)

When the new server has caught up, run on a computer that reaches both servers over SSH:

```bash
bash ops/pool-server/cutover.sh USER@NEW_IP root@72.61.21.209
```

Then in Cloudflare set `pool.quinvium.com` A → the new IP, **DNS only** (grey cloud, Stratum is not HTTP).
Caddy gets the HTTPS certificate on its own once the record points to the server.

## Back to the old server

`ssh USER@NEW_IP sudo systemctl stop quinvium-pool`, then `ssh root@72.61.21.209 systemctl enable --now quinvium-pool`
and point DNS back. Never run the pool on both servers with the same `pool.key`: both would send transactions from one account.
