// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {Invoq} from "../src/Invoq.sol";

contract MockERC20 {
    string public name = "Mock USD";
    string public symbol = "mUSD";
    uint8 public decimals = 6;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    uint256 public burnBps; // simulate fee-on-transfer

    function mint(address to, uint256 a) external {
        balanceOf[to] += a;
    }

    function setBurn(uint256 b) external {
        burnBps = b;
    }

    function approve(address s, uint256 a) external returns (bool) {
        allowance[msg.sender][s] = a;
        return true;
    }

    function transfer(address to, uint256 a) external returns (bool) {
        balanceOf[msg.sender] -= a;
        balanceOf[to] += a;
        return true;
    }

    function transferFrom(address f, address to, uint256 a) external returns (bool) {
        allowance[f][msg.sender] -= a;
        balanceOf[f] -= a;
        balanceOf[to] += a - (a * burnBps) / 10_000;
        return true;
    }
}

contract Rejector {
    receive() external payable {
        revert("no");
    }
}

contract InvoqTest is Test {
    Invoq invoq;
    MockERC20 usd;
    address treasury = makeAddr("treasury");
    address alice = makeAddr("alice"); // issuer
    address bob = makeAddr("bob"); // client
    address eve = makeAddr("eve");

    function setUp() public {
        invoq = new Invoq(treasury, 50); // 0.5%
        usd = new MockERC20();
        vm.deal(bob, 1_000 ether);
        vm.deal(eve, 1_000 ether);
        usd.mint(bob, 1_000_000e6);
    }

    function _native(address payer, uint32 escrow) internal returns (uint256) {
        vm.prank(alice);
        return invoq.createInvoice(payer, address(0), 10 ether, uint64(block.timestamp + 7 days), escrow, "{}");
    }

    // ---------------------------------------------------------------- create

    function test_create_storesEverything() public {
        vm.prank(alice);
        uint256 id = invoq.createInvoice(bob, address(usd), 250e6, 1234, 3 days, '{"t":"Design"}');
        Invoq.Invoice memory inv = invoq.getInvoice(id);
        assertEq(id, 1);
        assertEq(inv.issuer, alice);
        assertEq(inv.payer, bob);
        assertEq(inv.token, address(usd));
        assertEq(inv.amount, 250e6);
        assertEq(inv.dueDate, 1234);
        assertEq(inv.escrowPeriod, 3 days);
        assertEq(inv.feeBps, 50);
        assertEq(uint8(inv.status), uint8(Invoq.Status.Open));
        assertEq(inv.metadata, '{"t":"Design"}');
        assertEq(invoq.issuedBy(alice).length, 1);
        assertEq(invoq.billedTo(bob)[0], 1);
    }

    function test_create_reverts() public {
        vm.startPrank(alice);
        vm.expectRevert(Invoq.InvalidAmount.selector);
        invoq.createInvoice(address(0), address(0), 0, 0, 0, "");
        vm.expectRevert(Invoq.InvalidParam.selector);
        invoq.createInvoice(alice, address(0), 1, 0, 0, "");
        vm.expectRevert(Invoq.InvalidParam.selector);
        invoq.createInvoice(address(0), address(0), 1, 0, 181 days, "");
        vm.expectRevert(Invoq.UnsupportedToken.selector);
        invoq.createInvoice(address(0), eve, 1, 0, 0, "");
        vm.expectRevert(Invoq.InvalidParam.selector);
        invoq.createInvoice(address(0), address(0), 1, 0, 0, string(new bytes(8193)));
        vm.stopPrank();
    }

    // ---------------------------------------------------------------- instant native

    function test_payNative_instant_splitsFee() public {
        uint256 id = _native(address(0), 0);
        vm.prank(bob);
        invoq.payInvoice{value: 10 ether}(id);
        assertEq(alice.balance, 9.95 ether);
        assertEq(treasury.balance, 0.05 ether);
        Invoq.Invoice memory inv = invoq.getInvoice(id);
        assertEq(uint8(inv.status), uint8(Invoq.Status.Paid));
        assertEq(inv.paidBy, bob);
        assertEq(invoq.billedTo(bob)[0], id);
    }

    function test_pay_wrongValue() public {
        uint256 id = _native(address(0), 0);
        vm.prank(bob);
        vm.expectRevert(Invoq.WrongValue.selector);
        invoq.payInvoice{value: 9 ether}(id);
    }

    function test_pay_restrictedPayer() public {
        uint256 id = _native(bob, 0);
        vm.prank(eve);
        vm.expectRevert(Invoq.NotPayer.selector);
        invoq.payInvoice{value: 10 ether}(id);
    }

    function test_pay_twiceReverts() public {
        uint256 id = _native(address(0), 0);
        vm.prank(bob);
        invoq.payInvoice{value: 10 ether}(id);
        vm.prank(eve);
        vm.expectRevert(abi.encodeWithSelector(Invoq.InvalidStatus.selector, Invoq.Status.Paid));
        invoq.payInvoice{value: 10 ether}(id);
    }

    function test_pay_issuerCannotSelfPay() public {
        uint256 id = _native(address(0), 0);
        vm.deal(alice, 10 ether);
        vm.prank(alice);
        vm.expectRevert(Invoq.NotAuthorized.selector);
        invoq.payInvoice{value: 10 ether}(id);
    }

    function test_pay_nonexistent() public {
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(Invoq.InvalidStatus.selector, Invoq.Status.None));
        invoq.payInvoice{value: 1}(99);
    }

    // ---------------------------------------------------------------- erc20

    function test_payToken_instant() public {
        vm.prank(alice);
        uint256 id = invoq.createInvoice(address(0), address(usd), 1_000e6, 0, 0, "{}");
        vm.startPrank(bob);
        usd.approve(address(invoq), 1_000e6);
        invoq.payInvoice(id);
        vm.stopPrank();
        assertEq(usd.balanceOf(alice), 995e6);
        assertEq(usd.balanceOf(treasury), 5e6);
        assertEq(usd.balanceOf(address(invoq)), 0);
    }

    function test_payToken_rejectsNativeValue() public {
        vm.prank(alice);
        uint256 id = invoq.createInvoice(address(0), address(usd), 1e6, 0, 0, "{}");
        vm.startPrank(bob);
        usd.approve(address(invoq), 1e6);
        vm.expectRevert(Invoq.WrongValue.selector);
        invoq.payInvoice{value: 1}(id);
        vm.stopPrank();
    }

    function test_payToken_rejectsFeeOnTransfer() public {
        usd.setBurn(100);
        vm.prank(alice);
        uint256 id = invoq.createInvoice(address(0), address(usd), 1e6, 0, 0, "{}");
        vm.startPrank(bob);
        usd.approve(address(invoq), 1e6);
        vm.expectRevert(Invoq.UnsupportedToken.selector);
        invoq.payInvoice(id);
        vm.stopPrank();
    }

    // ---------------------------------------------------------------- escrow

    function test_escrow_payerReleasesEarly() public {
        uint256 id = _native(bob, 7 days);
        vm.prank(bob);
        invoq.payInvoice{value: 10 ether}(id);
        assertEq(address(invoq).balance, 10 ether);
        assertEq(uint8(invoq.getInvoice(id).status), uint8(Invoq.Status.Escrowed));

        vm.prank(eve);
        vm.expectRevert(Invoq.NotAuthorized.selector);
        invoq.releaseEscrow(id);

        vm.prank(bob);
        invoq.releaseEscrow(id);
        assertEq(alice.balance, 9.95 ether);
        assertEq(treasury.balance, 0.05 ether);
        assertEq(uint8(invoq.getInvoice(id).status), uint8(Invoq.Status.Released));
    }

    function test_escrow_anyoneReleasesAfterWindow() public {
        uint256 id = _native(address(0), 3 days);
        vm.prank(bob);
        invoq.payInvoice{value: 10 ether}(id);
        vm.warp(block.timestamp + 3 days);
        vm.prank(eve);
        invoq.releaseEscrow(id);
        assertEq(alice.balance, 9.95 ether);
    }

    function test_escrow_issuerRefunds() public {
        uint256 id = _native(address(0), 3 days);
        uint256 before = bob.balance;
        vm.prank(bob);
        invoq.payInvoice{value: 10 ether}(id);
        vm.prank(eve);
        vm.expectRevert(Invoq.NotIssuer.selector);
        invoq.refundEscrow(id);
        vm.prank(alice);
        invoq.refundEscrow(id);
        assertEq(bob.balance, before);
        assertEq(treasury.balance, 0);
        assertEq(uint8(invoq.getInvoice(id).status), uint8(Invoq.Status.Refunded));
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(Invoq.InvalidStatus.selector, Invoq.Status.Refunded));
        invoq.releaseEscrow(id);
    }

    function test_escrow_tokenRelease() public {
        vm.prank(alice);
        uint256 id = invoq.createInvoice(address(0), address(usd), 400e6, 0, 1 days, "{}");
        vm.startPrank(bob);
        usd.approve(address(invoq), 400e6);
        invoq.payInvoice(id);
        invoq.releaseEscrow(id);
        vm.stopPrank();
        assertEq(usd.balanceOf(alice), 398e6);
        assertEq(usd.balanceOf(treasury), 2e6);
    }

    // ---------------------------------------------------------------- cancel

    function test_cancel() public {
        uint256 id = _native(address(0), 0);
        vm.prank(eve);
        vm.expectRevert(Invoq.NotIssuer.selector);
        invoq.cancelInvoice(id);
        vm.prank(alice);
        invoq.cancelInvoice(id);
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(Invoq.InvalidStatus.selector, Invoq.Status.Cancelled));
        invoq.payInvoice{value: 10 ether}(id);
    }

    // ---------------------------------------------------------------- admin

    function test_feeSnapshot() public {
        uint256 id = _native(address(0), 0);
        invoq.setFeeBps(100);
        vm.prank(bob);
        invoq.payInvoice{value: 10 ether}(id);
        assertEq(treasury.balance, 0.05 ether); // old 0.5% kept
    }

    function test_admin_guards() public {
        vm.prank(eve);
        vm.expectRevert(Invoq.NotOwner.selector);
        invoq.setFeeBps(10);
        vm.expectRevert(Invoq.InvalidParam.selector);
        invoq.setFeeBps(101);
        vm.expectRevert(Invoq.InvalidParam.selector);
        invoq.setTreasury(address(0));
        invoq.transferOwnership(eve);
        vm.prank(bob);
        vm.expectRevert(Invoq.NotOwner.selector);
        invoq.acceptOwnership();
        vm.prank(eve);
        invoq.acceptOwnership();
        assertEq(invoq.owner(), eve);
    }

    function test_zeroFee() public {
        invoq.setFeeBps(0);
        uint256 id = _native(address(0), 0);
        vm.prank(bob);
        invoq.payInvoice{value: 10 ether}(id);
        assertEq(alice.balance, 10 ether);
    }

    function test_rejectingIssuerRevertsPayment() public {
        Rejector r = new Rejector();
        vm.prank(address(r));
        uint256 id = invoq.createInvoice(address(0), address(0), 1 ether, 0, 0, "");
        vm.prank(bob);
        vm.expectRevert(Invoq.TransferFailed.selector);
        invoq.payInvoice{value: 1 ether}(id);
        assertEq(uint8(invoq.getInvoice(id).status), uint8(Invoq.Status.Open));
    }

    function test_getInvoicesBatch() public {
        _native(address(0), 0);
        _native(bob, 0);
        uint256[] memory ids = invoq.issuedBy(alice);
        Invoq.Invoice[] memory all = invoq.getInvoices(ids);
        assertEq(all.length, 2);
        assertEq(all[1].payer, bob);
    }

    function testFuzz_feeMath(uint96 amount, uint16 bps) public {
        vm.assume(amount > 0);
        bps = uint16(bound(bps, 0, 100));
        invoq.setFeeBps(bps);
        vm.deal(bob, amount);
        vm.prank(alice);
        uint256 id = invoq.createInvoice(address(0), address(0), amount, 0, 0, "");
        vm.prank(bob);
        invoq.payInvoice{value: amount}(id);
        assertEq(alice.balance + treasury.balance, amount);
        assertEq(address(invoq).balance, 0);
    }
}
