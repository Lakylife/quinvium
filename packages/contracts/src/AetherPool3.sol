// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title A mining pool that cannot rob its miners, version 3: one summary per round instead of every share
/// @notice Version 2 sends every share to the chain; shares were over 99 % of all transactions and most of every node's data.
/// Here the pool server keeps the shares of a round and commits once: a Merkle root over all of them, the total work and
/// each miner's work. A few blocks later a block hash picks SAMPLES points in the round's work, weighted by work, and anyone
/// (normally the server) proves the shares under those points: the network checks their proof of work as in version 2.
/// A round whose proof does not come in time is void and the operator's bond goes to the miners. Inventing a share is caught
/// with probability 1 - (1 - f)^SAMPLES for a made-up fraction f of the work (88 % for 10 %, 99 % for 20 %).
///
/// The leaves are sorted by (miner, share hash) and each carries the work before it, so every miner owns one contiguous range
/// of the round's work. A sampled share must sit under its point, inside its miner's range, and the next leaf must continue
/// the work exactly and sort after it: repeated or overlapping shares fail like invented ones.
///
/// A miner the server leaves out (or anyone, if the server disappears) submits shares directly, as in version 2. A miner's
/// work in a round is then the work of its direct shares alone, never both, so submitting directly brings nothing to a
/// miner who was counted honestly.
///
/// Distribution, payouts and the server's gas refunds work as in version 2 (PPLNS over the last windowRounds rounds).
contract AetherPool3 {
    /// @dev A built-in function of the network, see packages/node/src/core/precompiles.js
    address private constant POW_VERIFY = 0x0000000000000000000000000000000000000100;
    uint256 private constant PROOF_BYTES = 224;
    uint256 private constant BPS = 10_000;
    uint256 private constant RATE_SHIFT = 128;
    uint256 private constant PAYOUT_GAS = 50_000;
    uint256 private constant SETTLE_PER_CALL = 4;
    uint256 private constant EMPTY_ROUNDS_PER_CALL = 256;
    uint256 private constant CLAIM_STEPS = 128;
    uint256 private constant TX_GAS = 21_000;
    uint256 private constant CALLDATA_GAS = 10;
    uint256 private constant REFUND_GAS = 15_000;
    uint256 public constant MAX_TIP = 2 gwei;
    uint256 public constant GAS_CAP_BPS = 100;
    uint256 public constant MAX_FEE_BPS = 500;

    uint256 public constant MIN_ROUND_BLOCKS = 16;
    /// @notice A round, its commit and its proof must fit into the 256 blocks whose hashes the chain still knows.
    uint256 public constant MAX_ROUND_BLOCKS = 128;
    uint256 public constant MAX_WINDOW_ROUNDS = 256;
    /// @notice After a round ends, the server has this many blocks to commit it.
    uint256 public constant COMMIT_WINDOW = 32;
    /// @notice The hash of the block this many blocks after the commit chooses the samples.
    uint256 public constant SEED_DELAY = 2;
    /// @notice After the commit, the proof must come within this many blocks.
    uint256 public constant PROVE_WINDOW = 64;
    uint256 public constant SAMPLES = 20;
    /// @notice Miners credited in one round (gas of the proof transaction).
    uint256 public constant MAX_MINERS = 128;
    uint256 public constant MAX_LEAVES = 1 << 24;

    uint8 public constant OK = 0;
    uint8 public constant REJECT_PROOF = 1;
    uint8 public constant REJECT_POOL = 2;
    uint8 public constant REJECT_ROUND = 3;
    uint8 public constant REJECT_CHAIN = 4;
    uint8 public constant REJECT_MINER = 5;
    uint8 public constant REJECT_WORK = 6;
    uint8 public constant REJECT_DUPLICATE = 7;

    struct Step {
        uint256 round;
        uint256 work;
        uint256 totalWork;
        uint256 totalRate;
    }

    struct Batch {
        bytes32 root;
        bytes32 minersHash;
        uint256 total;
        uint64 committedAt;
        uint32 count;
        bool proven;
        bool voided;
    }

    /// @notice One sampled share with its Merkle proof, and the leaf after it with its proof.
    struct Sample {
        bytes header;
        uint256 index;
        uint256 workBefore;
        bytes32[] proof;
        uint256 minerIndex;
        bytes32 nextHash;
        address nextMiner;
        uint256 nextCredit;
        uint256 nextWorkBefore;
        bytes32[] nextProof;
    }

    address public immutable operator;
    uint256 public immutable feeBps;
    uint256 public immutable roundBlocks;
    uint256 public immutable windowRounds;
    /// @notice The bond the operator keeps here while committing; a void round takes it for the miners.
    uint256 public immutable bond;
    string public name;
    string public url;

    Step[] public steps;
    uint256 public settledSteps;
    /// @notice The next round to close; earlier rounds are distributed.
    uint256 public nextRound;
    uint256 public reserved;
    uint256 public operatorOwed;
    uint256 public totalPaid;
    address public relayer;
    uint256 public feesWithdrawn;
    uint256 public gasRefunded;
    uint256 public bondHeld;
    uint256 public openBatches;
    uint256 private maxTouched;
    bool private touchedAny;
    uint256 private transient gasHold;

    mapping(uint256 round => Batch) public batches;
    mapping(uint256 round => uint256) public roundWork;
    /// @notice A miner's counted work in a round: its direct shares if it sent any, otherwise its committed work.
    mapping(uint256 round => mapping(address miner => uint256)) public workIn;
    mapping(uint256 round => mapping(address miner => uint256)) public batchIn;
    mapping(uint256 round => mapping(address miner => uint256)) public directIn;
    mapping(uint256 round => uint256) private stepOfRound; // index + 1
    mapping(address miner => uint256[]) private minerRounds;
    mapping(address miner => uint256) private cursor;
    mapping(address miner => mapping(uint256 step => uint256)) private paidRate;
    mapping(address miner => uint256) public owed;
    mapping(address miner => uint256) public paidTo;
    mapping(bytes32 share => bool) public seen;

    event RoundCommitted(uint256 indexed round, bytes32 root, uint256 count, uint256 total, bytes32 minersHash);
    event RoundProven(uint256 indexed round, uint256 miners, uint256 total);
    event RoundVoided(uint256 indexed round, uint256 slashed);
    /// @notice A direct share, or a miner's whole committed work in a proven round (number is then the round's last block).
    event ShareAccepted(address indexed miner, uint256 indexed round, uint256 number, uint256 credit);
    event StepSettled(uint256 indexed step, uint256 round, uint256 work, uint256 pot, uint256 fee);
    event Paid(address indexed to, uint256 amount);
    event PaymentFailed(address indexed miner, uint256 amount);
    event FeePaid(uint256 amount);
    event UrlChanged(string url);
    event RelayerChanged(address relayer);
    event GasRefunded(address indexed relayer, uint256 amount);
    event BondChanged(uint256 held);

    error InvalidSettings();
    error ShareRejected(uint8 reason);
    error NoValidShares();
    error NotOperator();
    error NothingToPay();
    error NotServer();
    error OutsideWindow();
    error AlreadyCommitted();
    error BondTooLow();
    error BadBatch();
    error BadSample(uint256 sample);
    error BatchOpen();

    constructor(
        address operator_,
        address relayer_,
        string memory name_,
        string memory url_,
        uint256 feeBps_,
        uint256 roundBlocks_,
        uint256 windowRounds_,
        uint256 bond_
    ) {
        if (
            operator_ == address(0) || feeBps_ > MAX_FEE_BPS || roundBlocks_ < MIN_ROUND_BLOCKS || roundBlocks_ > MAX_ROUND_BLOCKS
                || windowRounds_ == 0 || windowRounds_ > MAX_WINDOW_ROUNDS || bytes(name_).length == 0 || bytes(name_).length > 64
                || bytes(url_).length > 128 || bond_ == 0
        ) revert InvalidSettings();
        operator = operator_;
        relayer = relayer_ == address(0) ? operator_ : relayer_;
        feeBps = feeBps_;
        roundBlocks = roundBlocks_;
        windowRounds = windowRounds_;
        bond = bond_;
        name = name_;
        url = url_;
        nextRound = block.number / roundBlocks_;
    }

    /// @notice Accepts block rewards and voluntary contributions to miners.
    receive() external payable {}

    // ---- Gas refunds for the pool server (as in version 2) ----

    modifier refundsGas() {
        uint256 start = _hold();
        _;
        _refund(start, true);
    }

    function _price() private view returns (uint256 price) {
        price = tx.gasprice;
        uint256 cap = block.basefee + MAX_TIP;
        if (price > cap) price = cap;
    }

    function _free() private view returns (uint256) {
        return address(this).balance - reserved - bondHeld - gasHold;
    }

    function _hold() private returns (uint256 start) {
        start = gasleft();
        if (msg.sender != relayer) return start;
        uint256 most = (start + TX_GAS + msg.data.length * CALLDATA_GAS + REFUND_GAS) * _price();
        uint256 income = address(this).balance - bondHeld + totalPaid + feesWithdrawn + gasRefunded;
        uint256 limit = income * GAS_CAP_BPS / BPS;
        uint256 left = limit > gasRefunded ? limit - gasRefunded : 0;
        if (most > left) most = left;
        uint256 free = _free();
        if (most > free) most = free;
        gasHold = most;
    }

    function _refund(uint256 start, bool useful) private {
        uint256 hold = gasHold;
        if (hold == 0) return;
        gasHold = 0;
        if (!useful) return;
        uint256 cost = (start - gasleft() + TX_GAS + msg.data.length * CALLDATA_GAS + REFUND_GAS) * _price();
        if (cost > hold) cost = hold;
        gasRefunded += cost;
        (bool ok,) = relayer.call{value: cost, gas: PAYOUT_GAS}("");
        if (ok) emit GasRefunded(relayer, cost);
        else gasRefunded -= cost;
    }

    // ---- Bond ----

    /// @notice Anyone may add to the bond; only the operator takes it back, and not while a round waits for its proof.
    function depositBond() external payable {
        bondHeld += msg.value;
        emit BondChanged(bondHeld);
    }

    function withdrawBond(uint256 amount) external {
        if (msg.sender != operator) revert NotOperator();
        if (openBatches != 0) revert BatchOpen();
        if (amount > bondHeld) revert NothingToPay();
        bondHeld -= amount;
        (bool ok,) = operator.call{value: amount}("");
        if (!ok) revert NothingToPay();
        emit BondChanged(bondHeld);
    }

    // ---- Rounds ----

    /// @notice A round closes once neither a commit, a proof nor a direct share can arrive for it any more.
    function closedBefore() public view returns (uint256) {
        uint256 delay = COMMIT_WINDOW + PROVE_WINDOW + 1;
        return block.number < delay ? 0 : (block.number - delay) / roundBlocks;
    }

    function _isClosed(uint256 round) private view returns (bool) {
        return round < closedBefore() || round < nextRound;
    }

    /// @notice The pool server commits a finished round: a Merkle root over its shares, their count, the total work and
    /// the hash of the miners' list (abi.encode(address[] miners, uint256[] works), miners in ascending order).
    function commitRound(uint256 round, bytes32 root, uint256 count, uint256 total, bytes32 minersHash) external refundsGas {
        if (msg.sender != relayer && msg.sender != operator) revert NotServer();
        uint256 end = (round + 1) * roundBlocks;
        if (block.number < end || block.number > end + COMMIT_WINDOW || _isClosed(round)) revert OutsideWindow();
        Batch storage b = batches[round];
        if (b.committedAt != 0) revert AlreadyCommitted();
        if (count == 0 || count > MAX_LEAVES || total == 0 || root == bytes32(0)) revert BadBatch();
        if (bondHeld < bond) revert BondTooLow();
        b.root = root;
        b.minersHash = minersHash;
        b.total = total;
        b.committedAt = uint64(block.number);
        b.count = uint32(count);
        ++openBatches;
        emit RoundCommitted(round, root, count, total, minersHash);
    }

    /// @notice The points the samples must cover, once the seed block exists.
    function samplePoints(uint256 round) public view returns (uint256[] memory points) {
        Batch storage b = batches[round];
        if (b.committedAt == 0 || block.number <= b.committedAt + SEED_DELAY) revert OutsideWindow();
        bytes32 seed = blockhash(b.committedAt + SEED_DELAY);
        if (seed == bytes32(0)) revert OutsideWindow();
        points = new uint256[](SAMPLES);
        for (uint256 j; j < SAMPLES; ++j) points[j] = uint256(keccak256(abi.encode(seed, round, j))) % b.total;
    }

    /// @notice Proves a committed round with the sampled shares and credits its miners. Anyone may send it.
    function proveRound(uint256 round, address[] calldata miners, uint256[] calldata works, Sample[] calldata samples)
        external
        refundsGas
    {
        Batch storage b = batches[round];
        if (b.committedAt == 0 || b.proven || b.voided || block.number > b.committedAt + PROVE_WINDOW || _isClosed(round)) {
            revert OutsideWindow();
        }
        _checkRound(round, b, miners, works, samples);
        b.proven = true;
        --openBatches;
        uint256 last = (round + 1) * roundBlocks - 1;
        for (uint256 k; k < miners.length; ++k) {
            batchIn[round][miners[k]] = works[k];
            _recount(round, miners[k]);
            emit ShareAccepted(miners[k], round, last, works[k]);
        }
        emit RoundProven(round, miners.length, b.total);
        _settle(SETTLE_PER_CALL);
    }

    /// @dev Tree facts every sample is checked against, kept in memory to stay clear of the stack limit.
    struct Tree {
        uint256 round;
        uint256 count;
        uint256 total;
        uint256 depth;
        bytes32 root;
    }

    /// @dev The miners' list matches the commitment and adds up to the total, and all samples hold.
    function _checkRound(
        uint256 round,
        Batch storage b,
        address[] calldata miners,
        uint256[] calldata works,
        Sample[] calldata samples
    ) private view {
        if (miners.length == 0 || miners.length > MAX_MINERS || miners.length != works.length) revert BadBatch();
        if (samples.length != SAMPLES) revert BadBatch();
        if (keccak256(abi.encode(miners, works)) != b.minersHash) revert BadBatch();
        address[] memory owners = miners;
        uint256[] memory ends = new uint256[](miners.length);
        uint256 sum;
        for (uint256 k; k < miners.length; ++k) {
            if (works[k] == 0 || (k > 0 && miners[k] <= miners[k - 1])) revert BadBatch();
            sum += works[k];
            ends[k] = sum;
        }
        if (sum != b.total) revert BadBatch();
        uint256[] memory points = samplePoints(round);
        Tree memory t = Tree(round, b.count, b.total, _depth(b.count), b.root);
        for (uint256 j; j < SAMPLES; ++j) {
            if (!_checkSample(t, samples[j], points[j], owners, ends)) revert BadSample(j);
        }
    }

    /// @dev A sample is valid when its share covers the point, lies inside its miner's stretch of work and sits in the tree.
    function _checkSample(
        Tree memory t,
        Sample calldata s,
        uint256 point,
        address[] memory owners,
        uint256[] memory ends
    ) private view returns (bool) {
        (bool ok, address miner, uint256 credit, bytes32 hash) = _checkShare(t, s, point);
        uint256 k = s.minerIndex;
        if (!ok || k >= owners.length || owners[k] != miner) return false;
        uint256 start = k == 0 ? 0 : ends[k - 1];
        if (s.workBefore < start || s.workBefore + credit > ends[k]) return false;
        return _checkLeaves(t, s, miner, credit, hash);
    }

    /// @dev The sampled share is valid, belongs to the round and covers its point.
    function _checkShare(Tree memory t, Sample calldata s, uint256 point)
        private
        view
        returns (bool, address miner, uint256 credit, bytes32 hash)
    {
        uint8 result;
        uint256 number;
        (result, miner, credit, hash, number) = _verifyShare(s.header);
        bool ok = result == OK && number / roundBlocks == t.round && point >= s.workBefore && point < s.workBefore + credit;
        return (ok, miner, credit, hash);
    }

    /// @dev The share's leaf is in the tree, and so is the next leaf, which starts where this one ends and sorts after it.
    function _checkLeaves(Tree memory t, Sample calldata s, address miner, uint256 credit, bytes32 hash)
        private
        pure
        returns (bool)
    {
        if (s.index >= t.count || s.proof.length != t.depth) return false;
        bytes32 leaf = keccak256(abi.encode(hash, miner, credit, s.workBefore));
        if (_root(leaf, s.index, s.proof) != t.root) return false;
        if (s.index + 1 == t.count) return s.workBefore + credit == t.total;
        if (s.nextProof.length != t.depth || s.nextWorkBefore != s.workBefore + credit) return false;
        if (s.nextMiner < miner || (s.nextMiner == miner && s.nextHash <= hash)) return false;
        bytes32 next = keccak256(abi.encode(s.nextHash, s.nextMiner, s.nextCredit, s.nextWorkBefore));
        return _root(next, s.index + 1, s.nextProof) == t.root;
    }

    /// @notice After the proof window anyone voids an unproven round: its shares do not count and the bond goes to the miners.
    function voidRound(uint256 round) external {
        Batch storage b = batches[round];
        if (b.committedAt == 0 || b.proven || b.voided || block.number <= b.committedAt + PROVE_WINDOW) revert OutsideWindow();
        b.voided = true;
        --openBatches;
        uint256 slashed = bondHeld < bond ? bondHeld : bond;
        bondHeld -= slashed;
        emit RoundVoided(round, slashed);
        emit BondChanged(bondHeld);
    }

    function _depth(uint256 count) private pure returns (uint256 d) {
        while ((uint256(1) << d) < count) ++d;
    }

    /// @dev A binary tree padded with zero leaves to a power of two; the proof lists the siblings from the bottom.
    function _root(bytes32 node, uint256 index, bytes32[] calldata proof) private pure returns (bytes32) {
        for (uint256 i; i < proof.length; ++i) {
            node = (index >> i) & 1 == 0 ? keccak256(abi.encode(node, proof[i])) : keccak256(abi.encode(proof[i], node));
        }
        return node;
    }

    // ---- Direct shares (the way around a server that leaves a miner out) ----

    function submitShare(bytes calldata header) external refundsGas {
        uint8 result = _acceptDirect(header);
        if (result != OK) revert ShareRejected(result);
        _settle(SETTLE_PER_CALL);
    }

    function submitShares(bytes[] calldata headers) external refundsGas returns (uint256 accepted) {
        for (uint256 i; i < headers.length; ++i) {
            if (_acceptDirect(headers[i]) == OK) ++accepted;
        }
        if (accepted == 0) revert NoValidShares();
        _settle(SETTLE_PER_CALL);
    }

    /// @dev The share's proof of work through the network's built-in function, and the rules that do not depend on the round.
    function _verifyShare(bytes calldata header)
        private
        view
        returns (uint8, address miner, uint256 credit, bytes32 hash, uint256 number)
    {
        (bool ok, bytes memory proof) = POW_VERIFY.staticcall(header);
        if (!ok || proof.length != PROOF_BYTES) return (REJECT_PROOF, miner, credit, hash, number);
        (address coinbase, uint256 number_, bytes32 parent,, uint256 work, bytes32 extra, bytes32 hash_) =
            abi.decode(proof, (address, uint256, bytes32, uint256, uint256, bytes32, bytes32));
        hash = hash_;
        number = number_;
        if (coinbase != address(this)) return (REJECT_POOL, miner, credit, hash, number);
        if (number == 0 || blockhash(number - 1) != parent) return (REJECT_CHAIN, miner, credit, hash, number);
        miner = address(bytes20(extra));
        credit = uint96(uint256(extra));
        if (miner == address(0)) return (REJECT_MINER, miner, credit, hash, number);
        if (credit == 0 || work < credit) return (REJECT_WORK, miner, credit, hash, number);
        return (OK, miner, credit, hash, number);
    }

    function _acceptDirect(bytes calldata header) private returns (uint8) {
        (uint8 result, address miner, uint256 credit, bytes32 hash, uint256 number) = _verifyShare(header);
        if (result != OK) return result;
        uint256 round = number / roundBlocks;
        if (_isClosed(round)) return REJECT_ROUND;
        if (seen[hash]) return REJECT_DUPLICATE;
        seen[hash] = true;
        directIn[round][miner] += credit;
        _recount(round, miner);
        emit ShareAccepted(miner, round, number, credit);
        return OK;
    }

    /// @dev A miner's work in a round is its direct shares if any, otherwise its committed work; never both.
    function _recount(uint256 round, address miner) private {
        uint256 old = workIn[round][miner];
        uint256 direct = directIn[round][miner];
        uint256 next = direct != 0 ? direct : batchIn[round][miner];
        if (next == old) return;
        workIn[round][miner] = next;
        roundWork[round] = roundWork[round] - old + next;
        if (old == 0) minerRounds[miner].push(round);
        _touch(round);
    }

    /// @dev When every round with work so far is distributed, the rounds up to the first one that can still get work are
    /// empty: jump over them in one go instead of reading them one by one.
    function _touch(uint256 round) private {
        if (!touchedAny || nextRound > maxTouched) {
            uint256 closed = closedBefore();
            if (closed > nextRound) nextRound = closed;
        }
        if (!touchedAny || round > maxTouched) maxTouched = round;
        touchedAny = true;
    }

    // ---- Distribution ----

    function settle(uint256 maxSteps) external returns (uint256 done) {
        uint256 start = _hold();
        done = _settle(maxSteps);
        _refund(start, done != 0);
    }

    function _settle(uint256 maxSteps) private returns (uint256 done) {
        uint256 limit = closedBefore();
        uint256 round = nextRound;
        uint256 empty;
        while (round < limit && done < maxSteps && empty < EMPTY_ROUNDS_PER_CALL) {
            uint256 work = roundWork[round];
            if (work == 0) {
                ++empty;
            } else {
                steps.push(Step({round: round, work: work, totalWork: 0, totalRate: 0}));
                stepOfRound[round] = steps.length;
                _settleStep(steps.length - 1);
                ++done;
            }
            ++round;
        }
        nextRound = round;
        settledSteps = steps.length;
    }

    function _settleStep(uint256 index) private {
        Step storage step = steps[index];
        Step memory previous = index == 0 ? Step(0, 0, 0, 0) : steps[index - 1];
        uint256 total = previous.totalWork + step.work;
        step.totalWork = total;
        uint256 start = index >= windowRounds ? steps[index - windowRounds].totalWork : 0;
        uint256 pot = _free();
        uint256 fee = pot * feeBps / BPS;
        step.totalRate = previous.totalRate + (((pot - fee) << RATE_SHIFT) / (total - start));
        operatorOwed += fee;
        reserved += pot;
        emit StepSettled(index, step.round, step.work, pot, fee);
    }

    // ---- Payouts ----

    function _earned(address miner, uint256 round, uint256 step) private view returns (uint256 amount, uint256 rate, bool closed) {
        uint256 last = step + windowRounds - 1;
        closed = last < settledSteps;
        rate = steps[closed ? last : settledSteps - 1].totalRate;
        uint256 from = paidRate[miner][step];
        if (from == 0 && step != 0) from = steps[step - 1].totalRate;
        amount = (workIn[round][miner] * (rate - from)) >> RATE_SHIFT;
    }

    function claim(address miner) external returns (uint256 amount) {
        _settle(SETTLE_PER_CALL);
        amount = _pay(miner);
    }

    function payout(address[] calldata miners) external {
        uint256 start = _hold();
        _settle(SETTLE_PER_CALL);
        uint256 paid;
        for (uint256 i; i < miners.length; ++i) paid += _pay(miners[i]);
        _refund(start, paid != 0);
    }

    function _pay(address miner) private returns (uint256 amount) {
        amount = owed[miner];
        uint256[] storage list = minerRounds[miner];
        uint256 i = cursor[miner];
        uint256 end = list.length;
        uint256 scanned;
        for (uint256 j = i; j < end && scanned < CLAIM_STEPS; ++j) {
            uint256 round = list[j];
            uint256 index = stepOfRound[round];
            if (index == 0) {
                if (j == i) break;
                ++scanned;
                continue;
            }
            (uint256 earned, uint256 rate, bool closed) = _earned(miner, round, index - 1);
            amount += earned;
            if (closed && j == i) i = j + 1;
            else paidRate[miner][index - 1] = rate;
            ++scanned;
        }
        cursor[miner] = i;
        if (amount == 0) return 0;
        owed[miner] = 0;
        reserved -= amount;
        (bool ok,) = miner.call{value: amount, gas: PAYOUT_GAS}("");
        if (ok) {
            totalPaid += amount;
            paidTo[miner] += amount;
            emit Paid(miner, amount);
        } else {
            reserved += amount;
            owed[miner] = amount;
            emit PaymentFailed(miner, amount);
            amount = 0;
        }
    }

    function withdrawFee() external {
        uint256 amount = operatorOwed;
        if (amount == 0) revert NothingToPay();
        operatorOwed = 0;
        reserved -= amount;
        feesWithdrawn += amount;
        (bool ok,) = operator.call{value: amount}("");
        if (!ok) revert NothingToPay();
        emit FeePaid(amount);
    }

    function setRelayer(address relayer_) external {
        if (msg.sender != operator) revert NotOperator();
        relayer = relayer_;
        emit RelayerChanged(relayer_);
    }

    function setUrl(string calldata url_) external {
        if (msg.sender != operator) revert NotOperator();
        if (bytes(url_).length > 128) revert InvalidSettings();
        url = url_;
        emit UrlChanged(url_);
    }

    // ---- Reads for apps ----

    function stepCount() external view returns (uint256) {
        return steps.length;
    }

    function readyToSettle() external view returns (bool) {
        return nextRound < closedBefore();
    }

    function pendingOf(address miner) external view returns (uint256 amount) {
        amount = owed[miner];
        uint256[] storage list = minerRounds[miner];
        for (uint256 j = cursor[miner]; j < list.length; ++j) {
            uint256 index = stepOfRound[list[j]];
            if (index == 0) continue;
            (uint256 earned,,) = _earned(miner, list[j], index - 1);
            amount += earned;
        }
    }

    function unsettled() external view returns (uint256) {
        return _free();
    }

    /// @notice The work in the last windowRounds distributed rounds and the miner's part of it (as in version 2).
    function windowWork(address miner) external view returns (uint256 total, uint256 own) {
        uint256 count = steps.length;
        uint256 start = count > windowRounds ? count - windowRounds : 0;
        for (uint256 i = start; i < count; ++i) {
            total += steps[i].work;
            own += workIn[steps[i].round][miner];
        }
    }
}
