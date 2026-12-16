// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Hash time lock for atomic swaps between two chains
/// @notice The same code runs on Quinvium and on any EVM chain (BNB Chain, Ethereum).
///         Coins wait in the contract under the SHA-256 hash of a secret. Before the deadline only the
///         secret releases them to the recipient; after it they can only go back to the sender.
///         Nobody owns this contract: no admin, no pause, no fee.
contract AtomicSwap is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum State {
        None,
        Locked,
        Claimed,
        Refunded
    }

    struct Lock {
        address sender;
        address recipient;
        /// address(0) = the chain's own coin (QU on Quinvium, BNB on BNB Chain)
        address token;
        uint256 amount;
        bytes32 hashlock;
        uint64 timelock;
        State state;
    }

    /// A typo in the deadline must not lock coins for years.
    uint256 public constant MAX_TIMELOCK = 30 days;

    mapping(bytes32 => Lock) private locks;
    /// The secret of a hashlock once someone claimed with it, so the other side reads it with one call.
    mapping(bytes32 => bytes32) public revealed;

    event Locked(
        bytes32 indexed id,
        bytes32 indexed hashlock,
        address indexed sender,
        address recipient,
        address token,
        uint256 amount,
        uint64 timelock
    );
    event Claimed(bytes32 indexed id, bytes32 indexed hashlock, bytes32 secret);
    event Refunded(bytes32 indexed id, bytes32 indexed hashlock);

    error InvalidLock();
    error LockExists();
    error WrongState();
    error WrongSecret();
    error Expired();
    error TooEarly();
    error TransferFailed();

    /// @notice Locks coins for `recipient`. For a token, approve this contract first.
    /// @param salt any value; lets the same two people lock the same amount twice
    function lock(
        address recipient,
        address token,
        uint256 amount,
        bytes32 hashlock,
        uint64 timelock,
        bytes32 salt
    ) external payable nonReentrant returns (bytes32 id) {
        if (
            recipient == address(0) || recipient == msg.sender || amount == 0 || hashlock == bytes32(0)
                || timelock <= block.timestamp || timelock > block.timestamp + MAX_TIMELOCK
        ) revert InvalidLock();
        id = lockId(msg.sender, recipient, token, amount, hashlock, timelock, salt);
        if (locks[id].state != State.None) revert LockExists();

        if (token == address(0)) {
            if (msg.value != amount) revert InvalidLock();
        } else {
            if (msg.value != 0) revert InvalidLock();
            uint256 before = IERC20(token).balanceOf(address(this));
            IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
            // Tokens that take a fee on transfer would leave less than the other side was promised.
            if (IERC20(token).balanceOf(address(this)) - before != amount) revert InvalidLock();
        }

        locks[id] = Lock(msg.sender, recipient, token, amount, hashlock, timelock, State.Locked);
        emit Locked(id, hashlock, msg.sender, recipient, token, amount, timelock);
        _afterLock(id, locks[id]);
    }

    /// For contracts built on this one: locks coins this contract already holds (an offer's deposit). The contract itself
    /// is the sender, so a refund comes back to it and its _afterRefund hook decides where the coins go. Only derived
    /// contracts call it, so AtomicSwap's own code is unchanged.
    function _lockHeld(address recipient, address token, uint256 amount, bytes32 hashlock, uint64 timelock, bytes32 salt)
        internal
        returns (bytes32 id)
    {
        if (
            recipient == address(0) || recipient == address(this) || amount == 0 || hashlock == bytes32(0)
                || timelock <= block.timestamp || timelock > block.timestamp + MAX_TIMELOCK
        ) revert InvalidLock();
        id = lockId(address(this), recipient, token, amount, hashlock, timelock, salt);
        if (locks[id].state != State.None) revert LockExists();
        locks[id] = Lock(address(this), recipient, token, amount, hashlock, timelock, State.Locked);
        emit Locked(id, hashlock, address(this), recipient, token, amount, timelock);
        _afterLock(id, locks[id]);
    }

    /// @notice Anyone may call it (a watcher, a relayer); the coins always go to the recipient.
    function claim(bytes32 id, bytes32 secret) external nonReentrant {
        _claim(id, secret);
    }

    function _claim(bytes32 id, bytes32 secret) internal {
        Lock storage l = locks[id];
        if (l.state != State.Locked) revert WrongState();
        if (block.timestamp >= l.timelock) revert Expired();
        if (sha256(abi.encodePacked(secret)) != l.hashlock) revert WrongSecret();
        l.state = State.Claimed;
        revealed[l.hashlock] = secret;
        emit Claimed(id, l.hashlock, secret);
        _afterClaim(id, l);
        _pay(l.token, l.recipient, l.amount - _claimFees(id, l));
    }

    /// @notice After the deadline anyone may return the coins to the sender.
    function refund(bytes32 id) external nonReentrant {
        Lock storage l = locks[id];
        if (l.state != State.Locked) revert WrongState();
        if (block.timestamp < l.timelock) revert TooEarly();
        l.state = State.Refunded;
        emit Refunded(id, l.hashlock);
        _afterRefund(id, l);
        _pay(l.token, l.sender, l.amount);
    }

    function getLock(bytes32 id) public view returns (Lock memory) {
        return locks[id];
    }

    function lockId(
        address sender,
        address recipient,
        address token,
        uint256 amount,
        bytes32 hashlock,
        uint64 timelock,
        bytes32 salt
    ) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), sender, recipient, token, amount, hashlock, timelock, salt));
    }

    function _pay(address token, address to, uint256 amount) private {
        if (token == address(0)) {
            (bool ok, ) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            IERC20(token).safeTransfer(to, amount);
        }
    }

    // Hooks for the order book on Quinvium. On other chains they do nothing.
    function _afterLock(bytes32 id, Lock storage l) internal virtual {}
    function _afterClaim(bytes32 id, Lock storage l) internal virtual {}
    function _afterRefund(bytes32 id, Lock storage l) internal virtual {}
    /// Part of a claimed lock that went to those who sent the recipient's signed steps; already paid by the hook.
    function _claimFees(bytes32 id, Lock storage l) internal virtual returns (uint256) {}
}
