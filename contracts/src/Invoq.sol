// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice Minimal ERC-20 surface used by Invoq.
interface IERC20 {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @title Invoq — on-chain invoicing, payment links and escrow for the QIE blockchain
/// @notice Businesses and freelancers issue invoices denominated in native QIE or any ERC-20
///         (e.g. QIE Stable Coin). Clients settle from a shareable link. Settlement is either
///         instant (funds go straight to the issuer) or escrowed (funds are held until the payer
///         releases them, or automatically after a protection window chosen by the issuer).
/// @dev    Invoice details (line items, parties, notes) live in `metadata` as compact JSON so the
///         full document is reconstructable from chain state alone — no off-chain database.
contract Invoq {
    // ------------------------------------------------------------------ types

    enum Status {
        None, // 0 — does not exist
        Open, // 1 — awaiting payment
        Paid, // 2 — settled directly to issuer
        Escrowed, // 3 — paid, funds held by contract
        Released, // 4 — escrow released to issuer
        Refunded, // 5 — escrow returned to payer by issuer
        Cancelled // 6 — withdrawn by issuer before payment
    }

    struct Invoice {
        address issuer;
        address payer; // address(0) = anyone holding the link may pay
        address token; // address(0) = native QIE
        uint256 amount; // gross amount in token base units
        uint64 createdAt;
        uint64 dueDate; // informational; 0 = on receipt
        uint64 paidAt;
        uint64 releaseAt; // escrow auto-release timestamp (set at payment)
        uint32 escrowPeriod; // seconds; 0 = instant settlement
        uint16 feeBps; // protocol fee snapshot at creation
        Status status;
        address paidBy;
        string metadata;
    }

    // ------------------------------------------------------------------ constants

    uint16 public constant MAX_FEE_BPS = 100; // hard cap: 1%
    uint32 public constant MAX_ESCROW_PERIOD = 180 days;
    uint256 public constant MAX_METADATA_BYTES = 8192;

    // ------------------------------------------------------------------ storage

    address public owner;
    address public pendingOwner;
    address public treasury;
    uint16 public feeBps;

    uint256 public invoiceCount;
    mapping(uint256 => Invoice) private _invoices;
    mapping(address => uint256[]) private _issued;
    mapping(address => uint256[]) private _billed; // invoices where account is named payer or actual payer
    mapping(uint256 => mapping(address => bool)) private _billedIndexed;

    uint256 private _lock = 1;

    // ------------------------------------------------------------------ events

    event InvoiceCreated(
        uint256 indexed id,
        address indexed issuer,
        address indexed payer,
        address token,
        uint256 amount,
        uint64 dueDate,
        uint32 escrowPeriod
    );
    event InvoicePaid(uint256 indexed id, address indexed paidBy, uint256 amount, uint256 fee, bool escrowed);
    event EscrowReleased(uint256 indexed id, address indexed by, uint256 amountToIssuer);
    event EscrowRefunded(uint256 indexed id, address indexed to, uint256 amount);
    event InvoiceCancelled(uint256 indexed id);
    event FeeUpdated(uint16 feeBps);
    event TreasuryUpdated(address treasury);
    event OwnershipTransferStarted(address indexed from, address indexed to);
    event OwnershipTransferred(address indexed from, address indexed to);

    // ------------------------------------------------------------------ errors

    error NotOwner();
    error NotIssuer();
    error NotPayer();
    error NotAuthorized();
    error InvalidAmount();
    error InvalidStatus(Status current);
    error InvalidParam();
    error WrongValue();
    error TransferFailed();
    error UnsupportedToken();
    error Reentrancy();

    // ------------------------------------------------------------------ modifiers

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(address treasury_, uint16 feeBps_) {
        if (treasury_ == address(0) || feeBps_ > MAX_FEE_BPS) revert InvalidParam();
        owner = msg.sender;
        treasury = treasury_;
        feeBps = feeBps_;
        emit OwnershipTransferred(address(0), msg.sender);
        emit TreasuryUpdated(treasury_);
        emit FeeUpdated(feeBps_);
    }

    // ------------------------------------------------------------------ issuer actions

    /// @notice Issue a new invoice.
    /// @param payer        Restrict payment to this address, or address(0) for an open payment link.
    /// @param token        ERC-20 token address, or address(0) for native QIE.
    /// @param amount       Gross amount in token base units.
    /// @param dueDate      Unix timestamp the invoice is due (0 = due on receipt).
    /// @param escrowPeriod Seconds the payment is held before auto-release (0 = instant).
    /// @param metadata     Compact JSON document describing the invoice.
    function createInvoice(
        address payer,
        address token,
        uint256 amount,
        uint64 dueDate,
        uint32 escrowPeriod,
        string calldata metadata
    ) external returns (uint256 id) {
        if (amount == 0) revert InvalidAmount();
        if (escrowPeriod > MAX_ESCROW_PERIOD) revert InvalidParam();
        if (bytes(metadata).length > MAX_METADATA_BYTES) revert InvalidParam();
        if (payer == msg.sender) revert InvalidParam();
        if (token != address(0) && token.code.length == 0) revert UnsupportedToken();

        id = ++invoiceCount;
        Invoice storage inv = _invoices[id];
        inv.issuer = msg.sender;
        inv.payer = payer;
        inv.token = token;
        inv.amount = amount;
        inv.createdAt = uint64(block.timestamp);
        inv.dueDate = dueDate;
        inv.escrowPeriod = escrowPeriod;
        inv.feeBps = feeBps;
        inv.status = Status.Open;
        inv.metadata = metadata;

        _issued[msg.sender].push(id);
        if (payer != address(0)) _indexBilled(id, payer);

        emit InvoiceCreated(id, msg.sender, payer, token, amount, dueDate, escrowPeriod);
    }

    /// @notice Withdraw an unpaid invoice.
    function cancelInvoice(uint256 id) external {
        Invoice storage inv = _invoices[id];
        if (inv.issuer != msg.sender) revert NotIssuer();
        if (inv.status != Status.Open) revert InvalidStatus(inv.status);
        inv.status = Status.Cancelled;
        emit InvoiceCancelled(id);
    }

    /// @notice Issuer voluntarily returns escrowed funds to the payer (e.g. work not delivered).
    function refundEscrow(uint256 id) external nonReentrant {
        Invoice storage inv = _invoices[id];
        if (inv.issuer != msg.sender) revert NotIssuer();
        if (inv.status != Status.Escrowed) revert InvalidStatus(inv.status);
        inv.status = Status.Refunded;
        _send(inv.token, inv.paidBy, inv.amount);
        emit EscrowRefunded(id, inv.paidBy, inv.amount);
    }

    // ------------------------------------------------------------------ payer actions

    /// @notice Settle an invoice. Native invoices require `msg.value == amount`; ERC-20 invoices
    ///         require prior approval of `amount` to this contract.
    function payInvoice(uint256 id) external payable nonReentrant {
        Invoice storage inv = _invoices[id];
        if (inv.status != Status.Open) revert InvalidStatus(inv.status);
        if (inv.payer != address(0) && inv.payer != msg.sender) revert NotPayer();
        if (msg.sender == inv.issuer) revert NotAuthorized();

        uint256 amount = inv.amount;
        if (inv.token == address(0)) {
            if (msg.value != amount) revert WrongValue();
        } else {
            if (msg.value != 0) revert WrongValue();
            IERC20 t = IERC20(inv.token);
            uint256 before = t.balanceOf(address(this));
            _safeTransferFrom(inv.token, msg.sender, address(this), amount);
            // Reject fee-on-transfer / rebasing tokens: accounting must be exact.
            if (t.balanceOf(address(this)) - before != amount) revert UnsupportedToken();
        }

        inv.paidBy = msg.sender;
        inv.paidAt = uint64(block.timestamp);
        if (inv.payer == address(0)) _indexBilled(id, msg.sender);

        uint256 fee = (amount * inv.feeBps) / 10_000;
        if (inv.escrowPeriod == 0) {
            inv.status = Status.Paid;
            _settle(inv.token, inv.issuer, amount, fee);
            emit InvoicePaid(id, msg.sender, amount, fee, false);
        } else {
            inv.status = Status.Escrowed;
            inv.releaseAt = uint64(block.timestamp) + inv.escrowPeriod;
            emit InvoicePaid(id, msg.sender, amount, fee, true);
        }
    }

    /// @notice Release escrowed funds to the issuer. The payer may release at any time;
    ///         anyone may release once the protection window has elapsed.
    function releaseEscrow(uint256 id) external nonReentrant {
        Invoice storage inv = _invoices[id];
        if (inv.status != Status.Escrowed) revert InvalidStatus(inv.status);
        if (msg.sender != inv.paidBy && block.timestamp < inv.releaseAt) revert NotAuthorized();
        inv.status = Status.Released;
        uint256 fee = (inv.amount * inv.feeBps) / 10_000;
        _settle(inv.token, inv.issuer, inv.amount, fee);
        emit EscrowReleased(id, msg.sender, inv.amount - fee);
    }

    // ------------------------------------------------------------------ views

    function getInvoice(uint256 id) external view returns (Invoice memory) {
        return _invoices[id];
    }

    function getInvoices(uint256[] calldata ids) external view returns (Invoice[] memory out) {
        out = new Invoice[](ids.length);
        for (uint256 i; i < ids.length; ++i) out[i] = _invoices[ids[i]];
    }

    function issuedBy(address account) external view returns (uint256[] memory) {
        return _issued[account];
    }

    function billedTo(address account) external view returns (uint256[] memory) {
        return _billed[account];
    }

    // ------------------------------------------------------------------ admin

    /// @notice Applies to invoices created after the change only; existing invoices keep their snapshot.
    function setFeeBps(uint16 newFeeBps) external onlyOwner {
        if (newFeeBps > MAX_FEE_BPS) revert InvalidParam();
        feeBps = newFeeBps;
        emit FeeUpdated(newFeeBps);
    }

    function setTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert InvalidParam();
        treasury = newTreasury;
        emit TreasuryUpdated(newTreasury);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert NotOwner();
        emit OwnershipTransferred(owner, msg.sender);
        owner = msg.sender;
        pendingOwner = address(0);
    }

    // ------------------------------------------------------------------ internal

    function _indexBilled(uint256 id, address account) private {
        if (_billedIndexed[id][account]) return;
        _billedIndexed[id][account] = true;
        _billed[account].push(id);
    }

    function _settle(address token, address issuer, uint256 amount, uint256 fee) private {
        if (fee != 0) _send(token, treasury, fee);
        _send(token, issuer, amount - fee);
    }

    function _send(address token, address to, uint256 amount) private {
        if (amount == 0) return;
        if (token == address(0)) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            (bool ok, bytes memory data) = token.call(abi.encodeWithSelector(IERC20.transfer.selector, to, amount));
            if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
        }
    }

    function _safeTransferFrom(address token, address from, address to, uint256 amount) private {
        (bool ok, bytes memory data) =
            token.call(abi.encodeWithSelector(IERC20.transferFrom.selector, from, to, amount));
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }
}
