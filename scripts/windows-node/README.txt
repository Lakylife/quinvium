Quinvium full node for Windows

The node keeps a copy of the Quinvium chain, checks every block and serves JSON-RPC for wallets.
The Explorer is built in. Nothing else is needed: Node.js is inside quinvium-node.exe.

Mainnet
   Run start-node-mainnet.bat (or quinvium-node in a terminal) and keep the window open.
   If Windows asks for network access, allow it.
   JSON-RPC and the Explorer: http://127.0.0.1:8545

Testnet (coins without value, for trying things out)
   start-node-testnet.bat (or quinvium-node --network testnet), Explorer at http://127.0.0.1:8546

Mining: start the node with --stratum-port 3333 and point any Ethash miner at it, or use the
Quinvium app or the "Node-Miner" package from https://quinvium.com, which includes a GPU miner.

Command line: quinvium.cmd --help (wallet, transfers, search, notary, ...)
All node options: quinvium-node --help
Data: %USERPROFILE%\.aether\<network>

Installed with winget (winget install Quinvium.Node): the command quinvium-node works in any new terminal.
Source code: https://github.com/Lakylife/quinvium
