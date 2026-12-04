// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AtomicSwap} from "./AtomicSwap.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// @title P2P offers of QU for a coin on another chain, settled by atomic swaps
/// @notice The order book holds no coins: it lists offers and follows each trade. QU waits in this
///         contract's hash time lock; the other coin waits in AtomicSwap on its own chain.
///         A trade counts as done (event TradeFilled, the only source of the price chart) only when the
///         QU lock tied to it is claimed with the secret. Nobody owns this contract and it takes no fee.
///
///         The buyer of QU always creates the secret and locks the other coin first with the longer
///         deadline; the seller locks QU after seeing it, with the shorter deadline.
///
///         A buyer who has no QU yet can sign the Quinvium steps (take, reportCounterLock, claim) with EIP-712
///         instead of sending them. Anyone may send a signed step, usually the seller; the sender gets the fee the
///         buyer signed out of the QU the buyer claims. If the trade never fills, nobody pays the sender anything.
contract P2PExchange is AtomicSwap {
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
        /// the buyer's lock on the other chain, given by the buyer so the seller can check it with one call
        bytes32 counterLockId;
    }

    /// How long the buyer has to lock the other coin and the seller to lock QU, or the offer gets its amount back.
    /// Once the buyer has reported the lock on the other chain, the seller gets the same time again.
    uint256 public constant RESERVE_TTL = 2 hours;
    uint256 public constant MAX_OFFER_TTL = 90 days;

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
    event OfferCancelled(uint256 indexed id);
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

    error InvalidOffer();
    error OfferClosed();
    error InvalidTrade();
    error NotAllowed();
    error HashlockUsed();
    error BadSignature();
    error SignatureExpired();
    error FeeTooHigh();

    /// One sender of a buyer's signed step and what the buyer agreed to give them when the trade fills.
    struct RelayFee {
        address relayer;
        uint256 amount;
    }

    bytes32 private constant DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant NAME_HASH = keccak256("Quinvium P2P");
    bytes32 private constant VERSION_HASH = keccak256("1");
    bytes32 public constant TAKE_TYPEHASH = keccak256(
        "Take(uint256 offerId,uint256 quAmount,address takerCounterAddress,bytes32 hashlock,uint256 fee,uint256 deadline)"
    );
    bytes32 public constant REPORT_TYPEHASH =
        keccak256("ReportCounterLock(uint256 tradeId,bytes32 counterLockId,uint256 fee,uint256 deadline)");
    bytes32 public constant CLAIM_TYPEHASH = keccak256("Claim(bytes32 lockId,uint256 fee,uint256 deadline)");

    mapping(uint256 => RelayFee[]) private relayFees;
    /// Fees a relayer could not be paid directly (a contract that refused the coins); it takes them with withdrawRelayFees().
    mapping(address => uint256) public relayFeesOwed;

    event RelayFeeAdded(uint256 indexed id, address indexed relayer, uint256 amount);
    event RelayFeePaid(uint256 indexed id, address indexed relayer, uint256 amount);

    function postOffer(
        bool makerSellsQU,
        uint256 amount,
        uint256 minAmount,
        uint256 price,
        uint64 counterChainId,
        address counterToken,
        address makerCounterAddress,
        uint64 expiresAt
    ) external returns (uint256 id) {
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

    function cancelOffer(uint256 id) external {
        Offer storage o = offers[id];
        if (o.maker != msg.sender) revert NotAllowed();
        if (!o.open) revert OfferClosed();
        _close(id);
    }

    /// @notice An expired offer can be taken off the order book by anyone; running trades on it continue.
    function closeExpired(uint256 id) external {
        Offer storage o = offers[id];
        if (!o.open) revert OfferClosed();
        if (block.timestamp < o.expiresAt) revert TooEarly();
        _close(id);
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

    /// @notice Starts a trade on an offer. When the taker buys QU, they give the hash of their secret now;
    ///         when the maker buys, the maker gives it later with commit().
    function take(uint256 offerId, uint256 quAmount, address takerCounterAddress, bytes32 hashlock)
        external
        returns (uint256 id)
    {
        return _take(msg.sender, offerId, quAmount, takerCounterAddress, hashlock);
    }

    /// @notice Sends a buyer's signed take of a sell offer. The buyer gets the QU minus `fee`, which goes to the sender
    ///         when the trade fills.
    function takeFor(
        address taker,
        uint256 offerId,
        uint256 quAmount,
        address takerCounterAddress,
        bytes32 hashlock,
        uint256 fee,
        uint256 deadline,
        bytes calldata signature
    ) external returns (uint256 id) {
        _checkSigned(
            taker,
            keccak256(abi.encode(TAKE_TYPEHASH, offerId, quAmount, takerCounterAddress, hashlock, fee, deadline)),
            deadline,
            signature
        );
        // Only a buyer of QU signs a take: a seller must lock QU later and needs coins for that anyway.
        if (hashlock == bytes32(0)) revert InvalidTrade();
        id = _take(taker, offerId, quAmount, takerCounterAddress, hashlock);
        _addFee(id, fee);
    }

    function _take(address taker, uint256 offerId, uint256 quAmount, address takerCounterAddress, bytes32 hashlock)
        private
        returns (uint256 id)
    {
        Offer storage o = offers[offerId];
        if (!o.open || block.timestamp >= o.expiresAt) revert OfferClosed();
        if (
            taker == o.maker || takerCounterAddress == address(0) || quAmount == 0 || quAmount > o.remaining
                || (quAmount < o.minAmount && quAmount != o.remaining)
        ) revert InvalidTrade();
        uint256 counterAmount = (quAmount * o.price) / 1e18;
        if (counterAmount == 0) revert InvalidTrade();
        bool takerBuys = o.makerSellsQU;
        if (takerBuys != (hashlock != bytes32(0))) revert InvalidTrade();

        o.remaining -= quAmount;
        id = ++tradeCount;
        trades[id] = Trade(offerId, taker, takerCounterAddress, uint64(block.timestamp), TradeState.Reserved, quAmount, counterAmount, bytes32(0), bytes32(0), bytes32(0));
        tradesOf[taker].push(id);
        tradesOf[o.maker].push(id);
        emit TradeOpened(id, offerId, taker, quAmount, counterAmount);
        if (takerBuys) _commit(id, hashlock);
    }

    /// @notice The maker of a buy offer gives the hash of their secret after someone took the offer.
    function commit(uint256 id, bytes32 hashlock) external {
        Trade storage t = trades[id];
        Offer storage o = offers[t.offerId];
        if (t.state != TradeState.Reserved || t.hashlock != bytes32(0) || hashlock == bytes32(0)) revert InvalidTrade();
        if (msg.sender != o.maker || o.makerSellsQU) revert NotAllowed();
        _commit(id, hashlock);
    }

    /// @notice The buyer tells where their lock on the other chain is. It proves nothing by itself: the seller's app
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

    function withdrawRelayFees() external nonReentrant {
        uint256 amount = relayFeesOwed[msg.sender];
        relayFeesOwed[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert TransferFailed();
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

    /// @notice The seller did not lock QU in time: anyone may give the amount back to the offer.
    function release(uint256 id) external {
        Trade storage t = trades[id];
        if (t.state != TradeState.Reserved) revert InvalidTrade();
        if (block.timestamp < t.reservedAt + (t.counterLockId == bytes32(0) ? RESERVE_TTL : 2 * RESERVE_TTL)) revert TooEarly();
        t.state = TradeState.Released;
        _restore(t);
        emit TradeReleased(id);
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

    function _restore(Trade storage t) private {
        Offer storage o = offers[t.offerId];
        if (o.open) o.remaining += t.quAmount;
    }

    /// A QU lock from the seller to the buyer for exactly the trade's amount ties itself to the trade.
    function _afterLock(bytes32 lockId_, Lock storage l) internal override {
        uint256 id = tradeByHashlock[l.hashlock];
        if (id == 0) return;
        Trade storage t = trades[id];
        if (t.state != TradeState.Reserved || l.token != address(0) || l.amount != t.quAmount) return;
        (address seller, address buyer) = partiesOf(id);
        if (l.sender != seller || l.recipient != buyer) return;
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
            (bool ok, ) = f.relayer.call{value: f.amount, gas: 30_000}("");
            if (!ok) relayFeesOwed[f.relayer] += f.amount;
            emit RelayFeePaid(id, f.relayer, f.amount);
        }
    }

    function _afterRefund(bytes32 lockId_, Lock storage l) internal override {
        uint256 id = tradeByHashlock[l.hashlock];
        if (id == 0) return;
        Trade storage t = trades[id];
        if (t.lockId != lockId_) return;
        t.state = TradeState.Failed;
        _restore(t);
        emit TradeFailed(id);
    }
}
