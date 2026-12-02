// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AtomicSwap} from "./AtomicSwap.sol";

/// @title P2P offers of QU for a coin on another chain, settled by atomic swaps
/// @notice The order book holds no coins: it lists offers and follows each trade. QU waits in this
///         contract's hash time lock; the other coin waits in AtomicSwap on its own chain.
///         A trade counts as done (event TradeFilled, the only source of the price chart) only when the
///         QU lock tied to it is claimed with the secret. Nobody owns this contract and it takes no fee.
///
///         The buyer of QU always creates the secret and locks the other coin first with the longer
///         deadline; the seller locks QU after seeing it, with the shorter deadline.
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
        Offer storage o = offers[offerId];
        if (!o.open || block.timestamp >= o.expiresAt) revert OfferClosed();
        if (
            msg.sender == o.maker || takerCounterAddress == address(0) || quAmount == 0 || quAmount > o.remaining
                || (quAmount < o.minAmount && quAmount != o.remaining)
        ) revert InvalidTrade();
        uint256 counterAmount = (quAmount * o.price) / 1e18;
        if (counterAmount == 0) revert InvalidTrade();
        bool takerBuys = o.makerSellsQU;
        if (takerBuys != (hashlock != bytes32(0))) revert InvalidTrade();

        o.remaining -= quAmount;
        id = ++tradeCount;
        trades[id] = Trade(offerId, msg.sender, takerCounterAddress, uint64(block.timestamp), TradeState.Reserved, quAmount, counterAmount, bytes32(0), bytes32(0), bytes32(0));
        tradesOf[msg.sender].push(id);
        tradesOf[o.maker].push(id);
        emit TradeOpened(id, offerId, msg.sender, quAmount, counterAmount);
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
        Trade storage t = trades[id];
        if (t.state != TradeState.Reserved || t.hashlock == bytes32(0) || counterLockId == bytes32(0)) revert InvalidTrade();
        (, address buyer) = partiesOf(id);
        if (msg.sender != buyer) revert NotAllowed();
        t.counterLockId = counterLockId;
        emit CounterLocked(id, counterLockId);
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
