#!/bin/bash
# Moves the running Quinvium Pool server to a new server prepared with ops/pool-server/setup.sh.
# Run it on a computer that reaches both servers over SSH (the new one through a user with sudo):
#   bash ops/pool-server/cutover.sh ubuntu@NEW_IP [root@OLD_IP]
#
# It checks that the new server has caught up with the chain, stops the pool on the old server, copies the node key,
# the pool's gas key and its list of miners (never printed, never stored on this computer) and starts the pool on the
# new server. Miners are without a pool from the stop until DNS points to the new server, usually a few minutes:
# change the A record right after this script ends.
set -euo pipefail
NEW=${1:?usage: cutover.sh user@NEW_IP [root@OLD_IP]}
OLD=${2:-root@72.61.21.209}
DATA=/var/lib/quinvium/pool
MAX_LAG=${MAX_LAG:-20}
RPC='{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}'

height() { python3 -c 'import json,sys; print(int(json.load(sys.stdin)["result"], 16))'; }

echo "1/5 Comparing heights"
old_h=$(ssh "$OLD" "curl -s -m10 -H 'content-type: application/json' -d '$RPC' http://127.0.0.1:8555" | height)
new_h=$(ssh "$NEW" "curl -s -m10 -H 'content-type: application/json' -d '$RPC' http://127.0.0.1:8555" | height)
echo "    old server $old_h, new server $new_h"
if [ $((old_h - new_h)) -gt "$MAX_LAG" ]; then
  echo "The new server is $((old_h - new_h)) blocks behind. Wait until it catches up: ssh $NEW journalctl -fu quinvium-pool-sync"
  exit 1
fi
ssh "$NEW" "sudo test ! -f $DATA/pool.key" || { echo "The new server already has a pool key. Stopping so it is not overwritten."; exit 1; }

echo "2/5 Stopping the pool on the old server"
ssh "$OLD" "systemctl stop quinvium-pool && systemctl disable quinvium-pool 2>/dev/null; ls $DATA/pool.key $DATA/node.key >/dev/null"

echo "3/5 Copying the keys and the list of miners"
ssh "$OLD" "cd $DATA && tar -czf - node.key pool.key \$(ls pool-0x*.json 2>/dev/null)" \
  | ssh "$NEW" "sudo systemctl stop quinvium-pool-sync && sudo tar -C $DATA -xzf - && sudo sh -c 'chown quinvium:quinvium $DATA/*.key $DATA/pool-0x*.json 2>/dev/null; chmod 600 $DATA/*.key'"

echo "4/5 Starting the pool on the new server"
ssh "$NEW" "sudo systemctl disable quinvium-pool-sync && sudo systemctl enable --now quinvium-pool && sleep 15 && systemctl is-active quinvium-pool"

echo "5/5 Checking Stratum"
ip=$(ssh "$NEW" "curl -s -m10 https://api.ipify.org")
if nc -z -w 5 "$ip" 4444; then echo "    Stratum $ip:4444 answers"; else echo "    Stratum $ip:4444 does not answer: check the cloud firewall (TCP 4444, 80, 443)"; fi
cat <<EOF

The pool runs on the new server. Now in Cloudflare, DNS of quinvium.com:
  pool.quinvium.com  A  $ip  (DNS only, grey cloud)
Miners reconnect by themselves within minutes. Check: curl -s https://pool.quinvium.com -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"aether_poolInfo","params":[]}'
To go back: ssh $NEW sudo systemctl stop quinvium-pool, then ssh $OLD systemctl enable --now quinvium-pool and point DNS back.
EOF
