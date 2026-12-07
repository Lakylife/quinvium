#!/bin/bash
# Prepares a small free server (for example a Google Cloud e2-micro on Ubuntu 24.04) as the Quinvium Pool server.
# Run once as root on the new server:
#   curl -fsSL https://raw.githubusercontent.com/Lakylife/quinvium/main/ops/pool-server/setup.sh | sudo bash
#
# It installs Node.js 24 and Caddy, adds 2 GB of swap (an e2-micro has 1 GB of memory), downloads the node from GitHub
# and starts `quinvium-pool-sync`: a pruned mainnet node without the pool that downloads the chain into the pool's
# data folder. The pool itself (`quinvium-pool`) is installed but stays off until ops/pool-server/cutover.sh copies
# the pool keys from the old server. Nothing here creates a pool key, so the pool's gas account never changes.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

POOL_ADDRESS=${POOL_ADDRESS:-0xd7B63BCE0E77E0e53D7309e7E64cA4346e0dF5c8}
POOL_HOST=${POOL_HOST:-pool.quinvium.com}
REF=${REF:-main}
DATA=/var/lib/quinvium/pool

[ "$(uname -s)" = Linux ] && command -v apt-get >/dev/null || { echo "This script is for the new Ubuntu server, not this computer. Nothing was changed."; exit 1; }
[ "$(id -u)" = 0 ] || { echo "Run as root (sudo bash)"; exit 1; }

# 1. Swap: the node and npm need more than 1 GB while syncing.
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 2. Packages: security updates, firewall, Node.js 24, Caddy.
apt-get update
apt-get -y upgrade
apt-get -y install unattended-upgrades ufw curl ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https
if ! node -v 2>/dev/null | grep -q '^v24'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get -y install nodejs
fi
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update && apt-get -y install caddy
fi

# 3. User, folders and the node from GitHub (only packages/node is needed).
id quinvium >/dev/null 2>&1 || useradd --system --home /var/lib/quinvium --shell /usr/sbin/nologin quinvium
install -d -o quinvium -g quinvium -m 750 /var/lib/quinvium "$DATA"
install -d -m 755 /opt/quinvium /etc/quinvium
tmp=$(mktemp -d)
curl -fsSL "https://codeload.github.com/Lakylife/quinvium/tar.gz/$REF" | tar -xz -C "$tmp" --strip-components=1 --wildcards '*/packages/node/*'
rm -rf /opt/quinvium/packages
install -d /opt/quinvium/packages
cp -r "$tmp/packages/node" /opt/quinvium/packages/
rm -rf "$tmp"
(cd /opt/quinvium/packages/node && npm install --omit=dev --no-audit --no-fund)
echo "POOL_ADDRESS=$POOL_ADDRESS" > /etc/quinvium/pool.env

# 4. Services. The sync unit and the pool unit share the data folder and ports, so only one of them runs at a time.
NODE_ARGS="--network mainnet --data-dir $DATA --prune --rpc-host 127.0.0.1 --rpc-port 8555 --p2p-port 30534"
cat > /etc/systemd/system/quinvium-pool-sync.service <<EOF
# Downloads the mainnet chain into the pool's data folder before the pool moves here (ops/pool-server/setup.sh).
[Unit]
Description=Quinvium pool server: chain download before the move
After=network-online.target
Wants=network-online.target
Conflicts=quinvium-pool.service

[Service]
User=quinvium
Group=quinvium
WorkingDirectory=/opt/quinvium
ExecStart=/usr/bin/node /opt/quinvium/packages/node/src/cli.js $NODE_ARGS
Restart=always
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/var/lib/quinvium

[Install]
WantedBy=multi-user.target
EOF
cat > /etc/systemd/system/quinvium-pool.service <<EOF
# Quinvium Pool server (docs/POOLS.md): mainnet node with --pool, Stratum on 4444, HTTPS API through Caddy.
[Unit]
Description=Quinvium mining pool server
After=network-online.target
Wants=network-online.target
Conflicts=quinvium-pool-sync.service
ConditionPathExists=$DATA/pool.key

[Service]
User=quinvium
Group=quinvium
WorkingDirectory=/opt/quinvium
EnvironmentFile=/etc/quinvium/pool.env
ExecStart=/usr/bin/node /opt/quinvium/packages/node/src/cli.js $NODE_ARGS --stratum-host 0.0.0.0 --stratum-port 4444 --rate-limit 3000 --trust-proxy --no-mining-rpc --pool \${POOL_ADDRESS}
Restart=always
RestartSec=5
LimitNOFILE=65536
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/var/lib/quinvium

[Install]
WantedBy=multi-user.target
EOF

# 5. HTTPS for the pool API (the app's miner and the pool page). The certificate comes once DNS points here.
cat > /etc/caddy/Caddyfile <<EOF
$POOL_HOST {
	encode zstd gzip
	handle /robots.txt {
		respond "User-agent: *
Disallow: /
" 200
	}
	handle {
		reverse_proxy 127.0.0.1:8555
	}
}
EOF
systemctl reload caddy 2>/dev/null || systemctl restart caddy

# 6. Firewall on the server (the cloud provider's firewall must allow the same ports).
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 4444/tcp    # Stratum for miners
ufw allow 30534/tcp   # P2P of the pool node
ufw --force enable

systemctl daemon-reload
if [ -f "$DATA/pool.key" ]; then
  systemctl enable --now quinvium-pool
  echo "The pool key is already here: quinvium-pool is running."
else
  systemctl enable --now quinvium-pool-sync
  echo "Done. The chain is downloading: journalctl -fu quinvium-pool-sync"
  echo "When it has caught up, run ops/pool-server/cutover.sh on the computer that can reach both servers over SSH."
fi
