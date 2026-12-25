// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AtomicSwap} from "./AtomicSwap.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// @title P2P offers of QU for a coin on another chain, settled by atomic swaps; the seller holds the secrets
/// @notice PROPOSAL (19 December 2026), not deployed. The same exchange as P2PExchange, except that on a sell offer the
///         seller creates the secrets and gives their hashes when posting. A buyer who takes the offer gets the QU
///         locked for them at once, under the next hash of the offer; they lock the other coin under the same hash, and
///         the seller claims it by revealing the secret, which lets anyone claim the QU for the buyer. The seller acts
///         once per trade (the claim they want anyway) instead of locking QU and claiming later.
///         The seller locks first (QU, the longer deadline SELL_LOCK); the buyer second (the other coin, shorter).
///
///         Every offer is paid for in advance and stays locked until it expires; nobody can cancel it earlier.
///         A sell offer holds its QU in this contract from the moment it is posted, and the seller's lock for a trade
///         comes out of it. A buy offer names the maker's deposit in P2PVault on the other chain, which holds the other
///         coin until the same time; apps check that deposit before they show or take the offer. When an offer expires,
///         anyone may close it and what nobody took goes back to its maker.
///         QU waits in this contract's hash time lock; the other coin waits in P2PVault (an AtomicSwap) on its own chain.
///         A trade counts as done (event TradeFilled, the only source of the price chart) only when the
///         QU lock tied to it is claimed with the secret. Nobody owns this contract and it takes no fee.
///
///         On a buy offer nothing changed: the buyer (maker) creates the secret and locks the other coin first with
///         the longer deadline; the seller (taker) locks QU after seeing it, with the shorter deadline.
///
///         A buyer who has no QU yet can sign the Quinvium steps (take, reportCounterLock, claim) with EIP-712
///         instead of sending them. Anyone may send a signed step, usually the seller; the sender gets the fee the
///         buyer signed out of the QU the buyer claims. If the trade never fills, nobody pays the sender anything.
contract P2PExchange4 is AtomicSwap {
    constructor(uint64[] memory counterChainIds, address[] memory counterSwaps) {
        if (counterChainIds.length != counterSwaps.length) revert InvalidOffer();
        for (uint256 i = 0; i < counterChainIds.length; i++) {
            if (counterChainIds[i] == 0 || counterChainIds[i] == block.chainid || counterSwaps[i] == address(0)) revert InvalidOffer();
            counterSwapOf[counterChainIds[i]] = counterSwaps[i];
        }
    }

    enum TradeState {
        None,
        Reserved,
        Locked,
        Filled,
        Failed,
        Released
    }

    struct Offer {
        address maker;
        bool makerSellsQU;
        bool open;
        uint64 expiresAt;
        /// QU (wei) still on offer; amounts in running trades are already taken off
        uint256 remaining;
        /// the smallest trade in QU (wei); a trade for all that remains is always allowed
        uint256 minAmount;
        /// smallest units of the other coin for 1 QU (1e18 wei)
        uint256 price;
        uint64 counterChainId;
        address counterToken;
        /// the maker's address on the other chain
        address makerCounterAddress;
    }

    struct Trade {
        uint256 offerId;
        address taker;
        address takerCounterAddress;
        uint64 reservedAt;
        TradeState state;
        uint256 quAmount;
        uint256 counterAmount;
        bytes32 hashlock;
        bytes32 lockId;
        /// the buyer's lock on the other chain: on a sell offer computed here (counterLockIdOf), on a buy offer reported by the buyer
        bytes32 counterLockId;
    }

    /// How long the buyer has to lock the other coin and the seller to lock QU, or the offer gets its amount back.
    /// Once the buyer has reported the lock on the other chain, the seller gets the same time again.
    uint256 public constant RESERVE_TTL = 2 hours;
    uint256 public constant MAX_OFFER_TTL = 90 days;
    /// How long the QU of a trade on a sell offer stays locked for the buyer. The buyer's lock of the other coin must end
    /// well before (at most COUNTER_LOCK_MAX after the take), so after the seller's claim reveals the secret there are
    /// hours left to claim the QU for the buyer.
    uint64 public constant SELL_LOCK = 8 hours;
    /// Longest and shortest time the buyer's lock of the other coin may run, counted from the take. Its id is computed
    /// here from the trade's own terms, so a lock for less, to someone else or for longer can never be the trade's.
    uint64 public constant COUNTER_LOCK_MAX = 5 hours;
    uint64 public constant COUNTER_LOCK_MIN = 2 hours;
    /// Hashes a sell offer may give at once; each trade on the offer uses one.
    uint256 public constant MAX_HASHES = 64;
    /// Gas a payment to a maker or a relayer may use; one that refuses it takes the coins later with withdraw().
    uint256 private constant PAY_GAS = 30_000;

    uint256 public offerCount;
    uint256 public tradeCount;
    mapping(uint256 => Offer) private offers;
    mapping(uint256 => Trade) private trades;
    mapping(bytes32 => uint256) public tradeByHashlock;
    /// Ids of open offers, so apps can read the whole order book in pages instead of scanning every offer ever made.
    uint256[] private openIds;
    mapping(uint256 => uint256) private openSlot; // index + 1 in openIds
    /// Offers and trades of each address, so an app shows "my trades" with one call instead of reading every log.
    mapping(address => uint256[]) private offersOf;
    mapping(address => uint256[]) private tradesOf;
    /// QU this contract holds for a sell offer: what remains on offer plus what running trades reserved and have not locked yet.
    mapping(uint256 => uint256) public heldOf;
    /// The maker's deposit in P2PVault on the other chain that pays for a buy offer.
    mapping(uint256 => uint256) public counterDepositOf;
    /// Coins a maker or a relayer could not be paid directly (a contract that refused them); taken with withdraw().
    mapping(address => uint256) public owed;
    /// The trade whose QU is being locked from the offer right now, so the lock ties itself to that trade only.
    uint256 private lockingTrade;
    /// The seller's hashes of a sell offer, used in order, and the next one a buyer gets.
    mapping(uint256 => bytes32[]) private sellerHashes;
    mapping(uint256 => uint256) public nextHashOf;
    /// A hash given by any offer, so no two trades can ever share one (a revealed secret would open both).
    mapping(bytes32 => bool) public hashGiven;
    /// The AtomicSwap that holds the other coin on each counter chain, fixed at deployment.
    mapping(uint64 => address) public counterSwapOf;
    /// The deadline of the buyer's lock of the other coin for a trade on a sell offer.
    mapping(uint256 => uint64) public counterTimelockOf;

    event OfferPosted(
        uint256 indexed id,
        address indexed maker,
        bool makerSellsQU,
        uint256 amount,
        uint256 price,
        uint64 counterChainId,
        address counterToken,
        uint64 expiresAt
    );
    /// The offer left the order book (it expired). The name stays from the first version, which let makers cancel.
    event OfferCancelled(uint256 indexed id);
    /// QU of an expired sell offer that nobody took went back to the maker.
    event OfferReturned(uint256 indexed id, uint256 returned);
    event Paid(address indexed to, uint256 amount, bool owed);
    event TradeOpened(uint256 indexed id, uint256 indexed offerId, address indexed taker, uint256 quAmount, uint256 counterAmount);
    event TradeCommitted(uint256 indexed id, bytes32 hashlock);
    event CounterLocked(uint256 indexed id, bytes32 counterLockId);
    event TradeLocked(uint256 indexed id, bytes32 lockId);
    /// The trade really happened: the source of the price chart.
    event TradeFilled(
        uint256 indexed id,
        uint256 indexed offerId,
        uint64 counterChainId,
        address counterToken,
        uint256 quAmount,
        uint256 counterAmount
    );
    event TradeFailed(uint256 indexed id);
    event TradeReleased(uint256 indexed id);
    /// The seller gave more hashes to a sell offer; `salt` is what their app derives the secrets from again.
    event HashesAdded(uint256 indexed offerId, bytes32 salt, uint256 count);

    error InvalidOffer();
    error OfferClosed();
    error InvalidTrade();
    error NotAllowed();
    error HashlockUsed();
    error BadSignature();
    error SignatureExpired();
    error FeeTooHigh();
    error NoHashLeft();
    error HashTaken();

    /// One sender of a buyer's signed step and what the buyer agreed to give them when the trade fills.
    struct RelayFee {
        address relayer;
        uint256 amount;
    }

    bytes32 private constant DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant NAME_HASH = keccak256("Quinvium P2P");
    bytes32 private constant VERSION_HASH = keccak256("2");
    bytes32 public constant TAKE_TYPEHASH = keccak256(
        "Take(uint256 offerId,uint256 quAmount,address takerCounterAddress,bytes32 hashlock,uint64 counterTimelock,uint256 fee,uint256 deadline)"
    );
    bytes32 public constant REPORT_TYPEHASH =
        keccak256("ReportCounterLock(uint256 tradeId,bytes32 counterLockId,uint256 fee,uint256 deadline)");
    bytes32 public constant CLAIM_TYPEHASH = keccak256("Claim(bytes32 lockId,uint256 fee,uint256 deadline)");

    mapping(uint256 => RelayFee[]) private relayFees;

    event RelayFeeAdded(uint256 indexed id, address indexed relayer, uint256 amount);
    event RelayFeePaid(uint256 indexed id, address indexed relayer, uint256 amount);

    /// @notice Posts an offer to sell `amount` QU, sent with the call. The QU stays in this contract until the offer expires.
    ///         `hashlocks` are sha256 hashes of secrets only the seller knows, one per future trade, used in order; the
    ///         seller's app derives the secrets again from `salt` (with a signature of the seller's wallet), so nothing
    ///         has to be kept in a browser. More can be added later with addHashlocks().
    function postSellOffer(
        uint256 amount,
        uint256 minAmount,
        uint256 price,
        uint64 counterChainId,
        address counterToken,
        address makerCounterAddress,
        uint64 expiresAt,
        bytes32 salt,
        bytes32[] calldata hashlocks
    ) external payable returns (uint256 id) {
        // Nobody could take an offer for a chain this exchange has no swap for, and its QU would sit until it expires.
        if (msg.value != amount || counterSwapOf[counterChainId] == address(0)) revert InvalidOffer();
        id = _post(true, amount, minAmount, price, counterChainId, counterToken, makerCounterAddress, expiresAt);
        heldOf[id] = amount;
        _addHashes(id, salt, hashlocks);
    }

    /// @notice The seller gives more hashes to an open sell offer, when its trades used them all.
    function addHashlocks(uint256 id, bytes32 salt, bytes32[] calldata hashlocks) external {
        Offer storage o = offers[id];
        if (msg.sender != o.maker || !o.makerSellsQU) revert NotAllowed();
        if (!o.open) revert OfferClosed();
        _addHashes(id, salt, hashlocks);
    }

    function _addHashes(uint256 id, bytes32 salt, bytes32[] calldata hashlocks) private {
        bytes32[] storage list = sellerHashes[id];
        if (hashlocks.length == 0 || list.length - nextHashOf[id] + hashlocks.length > MAX_HASHES) revert InvalidOffer();
        for (uint256 i = 0; i < hashlocks.length; i++) {
            bytes32 h = hashlocks[i];
            if (h == bytes32(0) || hashGiven[h] || tradeByHashlock[h] != 0) revert HashTaken();
            hashGiven[h] = true;
            list.push(h);
        }
        emit HashesAdded(id, salt, hashlocks.length);
    }

    /// @notice The hash the next buyer of a sell offer gets (zero when none is left). A buyer's app reads it, computes
    ///         the id of its lock on the other chain with it and takes the offer with both.
    function nextHashlock(uint256 id) public view returns (bytes32) {
        bytes32[] storage list = sellerHashes[id];
        return nextHashOf[id] < list.length ? list[nextHashOf[id]] : bytes32(0);
    }

    /// @notice All hashes of a sell offer, in the order trades use them.
    function hashlocksOf(uint256 id) external view returns (bytes32[] memory) {
        return sellerHashes[id];
    }

    /// @notice Posts an offer to buy `amount` QU, paid for by deposit `counterDeposit` in P2PVault on the other chain.
    ///         This contract cannot see that chain: apps check that the deposit belongs to `makerCounterAddress`, holds
    ///         the token and stays locked until `expiresAt`, and show only as much of the offer as it covers.
    function postBuyOffer(
        uint256 amount,
        uint256 minAmount,
        uint256 price,
        uint64 counterChainId,
        address counterToken,
        address makerCounterAddress,
        uint64 expiresAt,
        uint256 counterDeposit
    ) external returns (uint256 id) {
        if (counterDeposit == 0) revert InvalidOffer();
        id = _post(false, amount, minAmount, price, counterChainId, counterToken, makerCounterAddress, expiresAt);
        counterDepositOf[id] = counterDeposit;
    }

    function _post(
        bool makerSellsQU,
        uint256 amount,
        uint256 minAmount,
        uint256 price,
        uint64 counterChainId,
        address counterToken,
        address makerCounterAddress,
        uint64 expiresAt
    ) private returns (uint256 id) {
        if (
            amount == 0 || minAmount > amount || price == 0 || counterChainId == 0 || counterChainId == block.chainid
                || makerCounterAddress == address(0) || expiresAt <= block.timestamp
                || expiresAt > block.timestamp + MAX_OFFER_TTL || (minAmount * price) / 1e18 == 0 && minAmount != 0
        ) revert InvalidOffer();
        id = ++offerCount;
        offers[id] = Offer(
            msg.sender, makerSellsQU, true, expiresAt, amount, minAmount, price, counterChainId, counterToken, makerCounterAddress
        );
        openIds.push(id);
        openSlot[id] = openIds.length;
        offersOf[msg.sender].push(id);
        emit OfferPosted(id, msg.sender, makerSellsQU, amount, price, counterChainId, counterToken, expiresAt);
    }

    /// @notice An expired offer can be taken off the order book by anyone, and the QU nobody took goes back to the maker.
    ///         Running trades on it continue; what they reserved goes back when they end without a lock.
    function closeExpired(uint256 id) external nonReentrant {
        Offer storage o = offers[id];
        if (!o.open) revert OfferClosed();
        if (block.timestamp < o.expiresAt) revert TooEarly();
        _close(id);
        if (o.makerSellsQU) {
            uint256 back = o.remaining;
            o.remaining = 0;
            heldOf[id] -= back;
            emit OfferReturned(id, back);
            if (back != 0) _payOut(o.maker, back);
        }
    }

    /// @notice Takes coins this contract could not pay directly (to a maker or a relayer that refused them).
    function withdraw() external nonReentrant {
        uint256 amount = owed[msg.sender];
        owed[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    /// Only the refund of a lock made from an offer sends QU here.
    receive() external payable {
        if (msg.sender != address(this)) revert NotAllowed();
    }

    function openOfferCount() external view returns (uint256) {
        return openIds.length;
    }

    /// @notice One page of the open order book. The order changes when offers close, so read it again after a change.
    function openOffers(uint256 start, uint256 count) external view returns (uint256[] memory ids, Offer[] memory list) {
        uint256 end = start + count > openIds.length ? openIds.length : start + count;
        uint256 n = end > start ? end - start : 0;
        ids = new uint256[](n);
        list = new Offer[](n);
        for (uint256 i = 0; i < n; i++) {
            ids[i] = openIds[start + i];
            list[i] = offers[ids[i]];
        }
    }

    /// @notice Sells QU into a buy offer. The maker (the buyer) gives the hash of their secret later with commit().
    function take(uint256 offerId, uint256 quAmount, address takerCounterAddress) external returns (uint256 id) {
        if (offers[offerId].makerSellsQU) revert InvalidTrade();
        return _take(msg.sender, offerId, quAmount, takerCounterAddress);
    }

    /// @notice Buys QU from a sell offer: the QU is locked for the buyer at once under `hashlock`, the offer's next hash
    ///         (an older one means someone took it first, and the call fails). Right after this call the buyer locks the
    ///         other coin on the counter chain with exactly the terms counterLockIdOf() fixes, under the same hash and
    ///         with `counterTimelock` (2 to 5 hours from now) as its deadline. The seller's app claims only that lock.
    function takeSell(uint256 offerId, uint256 quAmount, address takerCounterAddress, bytes32 hashlock, uint64 counterTimelock)
        external
        nonReentrant
        returns (uint256 id)
    {
        return _takeSell(msg.sender, offerId, quAmount, takerCounterAddress, hashlock, counterTimelock);
    }

    /// @notice Sends a buyer's signed takeSell. The buyer gets the QU minus `fee`, which goes to the sender when the trade
    ///         fills. A buyer with no QU needs nothing else on Quinvium: anyone may claim the QU for them.
    function takeFor(
        address taker,
        uint256 offerId,
        uint256 quAmount,
        address takerCounterAddress,
        bytes32 hashlock,
        uint64 counterTimelock,
        uint256 fee,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant returns (uint256 id) {
        _checkSigned(
            taker,
            keccak256(abi.encode(TAKE_TYPEHASH, offerId, quAmount, takerCounterAddress, hashlock, counterTimelock, fee, deadline)),
            deadline,
            signature
        );
        id = _takeSell(taker, offerId, quAmount, takerCounterAddress, hashlock, counterTimelock);
        _addFee(id, fee);
    }

    function _takeSell(
        address taker,
        uint256 offerId,
        uint256 quAmount,
        address takerCounterAddress,
        bytes32 hashlock,
        uint64 counterTimelock
    ) private returns (uint256 id) {
        Offer storage o = offers[offerId];
        address swap = counterSwapOf[o.counterChainId];
        if (
            !o.makerSellsQU || swap == address(0) || counterTimelock < block.timestamp + COUNTER_LOCK_MIN
                || counterTimelock > block.timestamp + COUNTER_LOCK_MAX
        ) revert InvalidTrade();
        bytes32 next = nextHashlock(offerId);
        if (next == bytes32(0)) revert NoHashLeft();
        if (hashlock != next) revert HashTaken();
        nextHashOf[offerId] += 1;
        id = _take(taker, offerId, quAmount, takerCounterAddress);
        _commit(id, hashlock);
        bytes32 counterLockId = counterLockIdOf(id, counterTimelock);
        trades[id].counterLockId = counterLockId;
        counterTimelockOf[id] = counterTimelock;
        emit CounterLocked(id, counterLockId);
        heldOf[offerId] -= quAmount;
        lockingTrade = id;
        _lockHeld(taker, address(0), quAmount, hashlock, uint64(block.timestamp) + SELL_LOCK, bytes32(id));
        lockingTrade = 0;
        if (trades[id].state != TradeState.Locked) revert InvalidTrade();
    }

    /// @notice The id the buyer's lock of the other coin must have, as AtomicSwap.lockId on the counter chain computes
    ///         it: from the buyer's counter address to the maker's, the offer's token, exactly the trade's amount, the
    ///         trade's hash, `timelock` and salt zero. The seller's app claims only a lock with this id, so it needs to
    ///         check nothing else in it.
    function counterLockIdOf(uint256 id, uint64 timelock) public view returns (bytes32) {
        Trade storage t = trades[id];
        Offer storage o = offers[t.offerId];
        return keccak256(
            abi.encode(
                uint256(o.counterChainId), counterSwapOf[o.counterChainId], t.takerCounterAddress, o.makerCounterAddress,
                o.counterToken, t.counterAmount, t.hashlock, timelock, bytes32(0)
            )
        );
    }

    function _take(address taker, uint256 offerId, uint256 quAmount, address takerCounterAddress) private returns (uint256 id) {
        Offer storage o = offers[offerId];
        if (!o.open || block.timestamp >= o.expiresAt) revert OfferClosed();
        if (
            taker == o.maker || takerCounterAddress == address(0) || quAmount == 0 || quAmount > o.remaining
                || (quAmount < o.minAmount && quAmount != o.remaining)
        ) revert InvalidTrade();
        uint256 counterAmount = (quAmount * o.price) / 1e18;
        if (counterAmount == 0) revert InvalidTrade();

        o.remaining -= quAmount;
        id = ++tradeCount;
        trades[id] = Trade(offerId, taker, takerCounterAddress, uint64(block.timestamp), TradeState.Reserved, quAmount, counterAmount, bytes32(0), bytes32(0), bytes32(0));
        tradesOf[taker].push(id);
        tradesOf[o.maker].push(id);
        emit TradeOpened(id, offerId, taker, quAmount, counterAmount);
    }

    /// @notice The maker of a buy offer gives the hash of their secret after someone took the offer.
    function commit(uint256 id, bytes32 hashlock) external {
        Trade storage t = trades[id];
        Offer storage o = offers[t.offerId];
        if (t.state != TradeState.Reserved || t.hashlock != bytes32(0) || hashlock == bytes32(0)) revert InvalidTrade();
        if (msg.sender != o.maker || o.makerSellsQU) revert NotAllowed();
        _commit(id, hashlock);
    }

    /// @notice On a buy offer the buyer (maker) tells where their lock on the other chain is (a sell offer's buyer gives
    ///         it with the take). It proves nothing by itself: the seller's app
    ///         reads that lock on the other chain and checks amount, token, recipient, hash and deadline before locking QU.
    function reportCounterLock(uint256 id, bytes32 counterLockId) external {
        (, address buyer) = partiesOf(id);
        if (msg.sender != buyer) revert NotAllowed();
        _report(id, counterLockId);
    }

    /// @notice Sends the buyer's signed report of their lock on the other chain. A signed report is accepted only
    ///         while no lock is reported yet, so an old signature cannot replace a newer report.
    function reportCounterLockFor(uint256 id, bytes32 counterLockId, uint256 fee, uint256 deadline, bytes calldata signature)
        external
    {
        (, address buyer) = partiesOf(id);
        _checkSigned(buyer, keccak256(abi.encode(REPORT_TYPEHASH, id, counterLockId, fee, deadline)), deadline, signature);
        if (trades[id].counterLockId != bytes32(0)) revert InvalidTrade();
        _report(id, counterLockId);
        _addFee(id, fee);
    }

    function _report(uint256 id, bytes32 counterLockId) private {
        Trade storage t = trades[id];
        if (t.state != TradeState.Reserved || t.hashlock == bytes32(0) || counterLockId == bytes32(0)) revert InvalidTrade();
        t.counterLockId = counterLockId;
        emit CounterLocked(id, counterLockId);
    }

    /// @notice Claims the QU of a trade with the buyer's secret and their signature of the fee for the sender.
    ///         A plain claim() works too and costs the buyer no extra fee; fees for earlier signed steps are paid either way.
    function claimFor(bytes32 lockId_, bytes32 secret, uint256 fee, uint256 deadline, bytes calldata signature)
        external
        nonReentrant
    {
        Lock memory l = getLock(lockId_);
        uint256 id = tradeByHashlock[l.hashlock];
        if (id == 0 || trades[id].lockId != lockId_) revert InvalidTrade();
        _checkSigned(l.recipient, keccak256(abi.encode(CLAIM_TYPEHASH, lockId_, fee, deadline)), deadline, signature);
        _addFee(id, fee);
        _claim(lockId_, secret);
    }

    /// @notice Who sent the buyer's signed steps of a trade and what each gets when it fills.
    function relayFeesOf(uint256 id) external view returns (RelayFee[] memory) {
        return relayFees[id];
    }

    /// @notice The EIP-712 domain the buyer signs in: name "Quinvium P2P", version "1", this chain and this contract.
    function domainSeparator() public view returns (bytes32) {
        return keccak256(abi.encode(DOMAIN_TYPEHASH, NAME_HASH, VERSION_HASH, block.chainid, address(this)));
    }

    // No immutables: the Explorer checks this contract's code against a hash of the compiled code.
    function _checkSigned(address signer, bytes32 structHash, uint256 deadline, bytes calldata signature) private view {
        if (block.timestamp > deadline) revert SignatureExpired();
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", domainSeparator(), structHash));
        (address got, ECDSA.RecoverError err, ) = ECDSA.tryRecover(digest, signature);
        if (err != ECDSA.RecoverError.NoError || got != signer || signer == address(0)) revert BadSignature();
    }

    /// The buyer must keep part of the QU: all fees of a trade together stay below its amount.
    function _addFee(uint256 id, uint256 fee) private {
        if (fee == 0) return;
        RelayFee[] storage list = relayFees[id];
        uint256 total = fee;
        for (uint256 i = 0; i < list.length; i++) total += list[i].amount;
        if (total >= trades[id].quAmount) revert FeeTooHigh();
        list.push(RelayFee(msg.sender, fee));
        emit RelayFeeAdded(id, msg.sender, fee);
    }

    /// @notice The seller did not lock QU in time: anyone may give the amount back to the offer, or to the maker of a
    ///         sell offer that has already closed.
    function release(uint256 id) external nonReentrant {
        Trade storage t = trades[id];
        if (t.state != TradeState.Reserved) revert InvalidTrade();
        if (block.timestamp < t.reservedAt + (t.counterLockId == bytes32(0) ? RESERVE_TTL : 2 * RESERVE_TTL)) revert TooEarly();
        t.state = TradeState.Released;
        emit TradeReleased(id);
        _giveBack(t);
    }

    /// @notice The newest `count` offers of `user` before position `end` (use type(uint256).max for the newest) and how many there are.
    function userOffers(address user, uint256 end, uint256 count) external view returns (uint256[] memory ids, uint256 total) {
        return _slice(offersOf[user], end, count);
    }

    /// @notice The newest `count` trades `user` takes part in (as maker or taker) before position `end`, and how many there are.
    function userTrades(address user, uint256 end, uint256 count) external view returns (uint256[] memory ids, uint256 total) {
        return _slice(tradesOf[user], end, count);
    }

    function _slice(uint256[] storage list, uint256 end, uint256 count) private view returns (uint256[] memory ids, uint256 total) {
        total = list.length;
        if (end > total) end = total;
        uint256 n = count < end ? count : end;
        ids = new uint256[](n);
        for (uint256 i = 0; i < n; i++) ids[i] = list[end - 1 - i];
    }

    function getOffer(uint256 id) external view returns (Offer memory) {
        return offers[id];
    }

    function getTrade(uint256 id) external view returns (Trade memory) {
        return trades[id];
    }

    /// The two sides of a trade: who sends QU and who gets it.
    function partiesOf(uint256 id) public view returns (address seller, address buyer) {
        Trade storage t = trades[id];
        Offer storage o = offers[t.offerId];
        (seller, buyer) = o.makerSellsQU ? (o.maker, t.taker) : (t.taker, o.maker);
    }

    function _commit(uint256 id, bytes32 hashlock) private {
        if (tradeByHashlock[hashlock] != 0) revert HashlockUsed();
        // A buyer's own hash on a buy offer must not be one a sell offer still holds for a later trade.
        if (!offers[trades[id].offerId].makerSellsQU && hashGiven[hashlock]) revert HashlockUsed();
        tradeByHashlock[hashlock] = id;
        trades[id].hashlock = hashlock;
        emit TradeCommitted(id, hashlock);
    }

    function _close(uint256 id) private {
        offers[id].open = false;
        uint256 slot = openSlot[id];
        uint256 lastId = openIds[openIds.length - 1];
        openIds[slot - 1] = lastId;
        openSlot[lastId] = slot;
        openIds.pop();
        delete openSlot[id];
        emit OfferCancelled(id);
    }

    /// The amount of a trade that ended without QU changing hands goes back on offer, or to the maker of a closed sell
    /// offer (the QU is still in this contract). A buy offer that closed meanwhile just does not take it back.
    function _giveBack(Trade storage t) private {
        Offer storage o = offers[t.offerId];
        if (o.open) {
            o.remaining += t.quAmount;
        } else if (o.makerSellsQU) {
            heldOf[t.offerId] -= t.quAmount;
            _payOut(o.maker, t.quAmount);
        }
    }

    /// Pays QU to a maker without letting them block the step: what they refuse they take with withdraw().
    function _payOut(address to, uint256 amount) private {
        (bool ok, ) = to.call{value: amount, gas: PAY_GAS}("");
        if (!ok) owed[to] += amount;
        emit Paid(to, amount, !ok);
    }

    /// A QU lock to the buyer for exactly the trade's amount ties itself to the trade: on a sell offer only the lock out
    /// of the offer at the take (takeSell), on a buy offer a lock from the taker's wallet.
    function _afterLock(bytes32 lockId_, Lock storage l) internal override {
        uint256 id = tradeByHashlock[l.hashlock];
        if (id == 0) return;
        Trade storage t = trades[id];
        if (t.state != TradeState.Reserved || l.token != address(0) || l.amount != t.quAmount) return;
        (address seller, address buyer) = partiesOf(id);
        if (l.recipient != buyer) return;
        if (offers[t.offerId].makerSellsQU ? (l.sender != address(this) || lockingTrade != id) : l.sender != seller) return;
        t.state = TradeState.Locked;
        t.lockId = lockId_;
        emit TradeLocked(id, lockId_);
    }

    function _afterClaim(bytes32 lockId_, Lock storage l) internal override {
        uint256 id = tradeByHashlock[l.hashlock];
        if (id == 0) return;
        Trade storage t = trades[id];
        if (t.lockId != lockId_) return;
        t.state = TradeState.Filled;
        Offer storage o = offers[t.offerId];
        emit TradeFilled(id, t.offerId, o.counterChainId, o.counterToken, t.quAmount, t.counterAmount);
    }

    function _claimFees(bytes32 lockId_, Lock storage l) internal override returns (uint256 total) {
        uint256 id = tradeByHashlock[l.hashlock];
        if (id == 0 || trades[id].lockId != lockId_) return 0;
        RelayFee[] storage list = relayFees[id];
        for (uint256 i = 0; i < list.length; i++) {
            RelayFee storage f = list[i];
            total += f.amount;
            // A relayer that refuses the coins must not block the buyer's claim: it takes them later.
            (bool ok, ) = f.relayer.call{value: f.amount, gas: PAY_GAS}("");
            if (!ok) owed[f.relayer] += f.amount;
            emit RelayFeePaid(id, f.relayer, f.amount);
        }
    }

    function _afterRefund(bytes32 lockId_, Lock storage l) internal override {
        uint256 id = tradeByHashlock[l.hashlock];
        if (id == 0) return;
        Trade storage t = trades[id];
        if (t.lockId != lockId_) return;
        t.state = TradeState.Failed;
        emit TradeFailed(id);
        // A lock out of a sell offer comes back to this contract (it was the sender), so the offer holds the QU again.
        if (l.sender == address(this)) heldOf[t.offerId] += t.quAmount;
        _giveBack(t);
    }
}
