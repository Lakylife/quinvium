// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {AtomicSwap} from "./AtomicSwap.sol";

/// @title Atomic swaps with deposits that pay for P2P buy offers, for the other chain of the Quinvium P2P market
/// @notice Everything AtomicSwap does, plus deposits. A maker who wants to buy QU puts the coin in a deposit that stays
///         locked until the offer on Quinvium expires; the offer names the deposit, and apps show it only as far as the
///         deposit covers it. While a deposit is locked its coins leave it only into a swap lock that the owner makes for
///         a trade; a refund of that lock returns them to the deposit. After the unlock time the owner takes the rest.
///         Nobody owns this contract: no admin, no pause, no fee.
contract P2PVault is AtomicSwap {
    using SafeERC20 for IERC20;

    struct Deposit {
        address owner;
        /// address(0) = the chain's own coin
        address token;
        /// what the deposit holds now; coins in running swap locks are not counted
        uint256 amount;
        uint64 unlockAt;
    }

    /// The longest offer on Quinvium lasts 90 days; a deposit may stay a little longer.
    uint256 public constant MAX_DEPOSIT_TTL = 91 days;

    uint256 public depositCount;
    mapping(uint256 => Deposit) private deposits;
    mapping(address => uint256[]) private depositsOf;
    /// The deposit a swap lock was made from, so its refund goes back there.
    mapping(bytes32 => uint256) public depositOfLock;

    event Deposited(uint256 indexed id, address indexed owner, address token, uint256 amount, uint64 unlockAt);
    event LockedFromDeposit(uint256 indexed id, bytes32 indexed lockId, uint256 amount);
    event Returned(uint256 indexed id, bytes32 indexed lockId, uint256 amount);
    event Withdrawn(uint256 indexed id, uint256 amount);

    error InvalidDeposit();

    /// @notice Puts coins in a deposit locked until `unlockAt`. For a token, approve this contract first.
    function deposit(address token, uint256 amount, uint64 unlockAt) external payable nonReentrant returns (uint256 id) {
        if (amount == 0 || unlockAt <= block.timestamp || unlockAt > block.timestamp + MAX_DEPOSIT_TTL) revert InvalidDeposit();
        if (token == address(0)) {
            if (msg.value != amount) revert InvalidDeposit();
        } else {
            if (msg.value != 0) revert InvalidDeposit();
            uint256 before = IERC20(token).balanceOf(address(this));
            IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
            // Tokens that take a fee on transfer would leave less than the offer promises.
            if (IERC20(token).balanceOf(address(this)) - before != amount) revert InvalidDeposit();
        }
        id = ++depositCount;
        deposits[id] = Deposit(msg.sender, token, amount, unlockAt);
        depositsOf[msg.sender].push(id);
        emit Deposited(id, msg.sender, token, amount, unlockAt);
    }

    /// @notice The owner locks part of a deposit for the seller of a trade, as `lock` does from the wallet. The lock's
    ///         sender is this contract, so a refund comes back to the deposit.
    function lockFromDeposit(
        uint256 depositId,
        address recipient,
        uint256 amount,
        bytes32 hashlock,
        uint64 timelock,
        bytes32 salt
    ) external nonReentrant returns (bytes32 id) {
        Deposit storage d = deposits[depositId];
        if (msg.sender != d.owner || recipient == msg.sender || amount == 0 || amount > d.amount) revert InvalidDeposit();
        d.amount -= amount;
        id = _lockHeld(recipient, d.token, amount, hashlock, timelock, salt);
        depositOfLock[id] = depositId;
        emit LockedFromDeposit(depositId, id, amount);
    }

    /// @notice After the unlock time the owner takes what the deposit still holds. It can be called again when a
    ///         refunded lock brings coins back later.
    function withdraw(uint256 depositId) external nonReentrant {
        Deposit storage d = deposits[depositId];
        if (msg.sender != d.owner) revert InvalidDeposit();
        if (block.timestamp < d.unlockAt) revert TooEarly();
        uint256 amount = d.amount;
        d.amount = 0;
        emit Withdrawn(depositId, amount);
        if (d.token == address(0)) {
            (bool ok, ) = msg.sender.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            IERC20(d.token).safeTransfer(msg.sender, amount);
        }
    }

    function getDeposit(uint256 id) external view returns (Deposit memory) {
        return deposits[id];
    }

    /// @notice The newest `count` deposits of `owner` before position `end` (type(uint256).max for the newest) and how many there are.
    function userDeposits(address owner, uint256 end, uint256 count) external view returns (uint256[] memory ids, uint256 total) {
        uint256[] storage list = depositsOf[owner];
        total = list.length;
        if (end > total) end = total;
        uint256 n = count < end ? count : end;
        ids = new uint256[](n);
        for (uint256 i = 0; i < n; i++) ids[i] = list[end - 1 - i];
    }

    /// Only the refund of a lock made from a deposit sends the chain's own coin here.
    receive() external payable {
        if (msg.sender != address(this)) revert InvalidDeposit();
    }

    /// The refund pays this contract (the lock's sender); the coins belong to the deposit again.
    function _afterRefund(bytes32 lockId_, Lock storage l) internal override {
        uint256 depositId = depositOfLock[lockId_];
        if (depositId == 0) return;
        deposits[depositId].amount += l.amount;
        emit Returned(depositId, lockId_, l.amount);
    }
}
