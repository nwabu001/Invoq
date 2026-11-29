// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {Invoq, IERC20} from "../src/Invoq.sol";

/// Runs Invoq against a live copy of QIE mainnet, using the real QUSDC token contract.
/// Nothing is sent to the real network: Foundry copies chain state locally.
///   forge test --match-contract InvoqForkTest --fork-url qie -vv
contract InvoqForkTest is Test {
    address constant QUSDC = 0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5;

    Invoq invoq;
    address treasury = makeAddr("treasury");
    address merchant = makeAddr("merchant");
    address client = makeAddr("client");

    function setUp() public {
        if (block.chainid != 1990) vm.skip(true); // only meaningful on a QIE mainnet fork
        invoq = new Invoq(treasury, 50); // 0.5% fee to prove the split
        deal(QUSDC, client, 10_000e6); // give the test client 10,000 QUSDC
        vm.deal(client, 100 ether); // and some QIE for gas / native payments
    }

    function test_fork_qusdcInstantPayment() public {
        vm.prank(merchant);
        uint256 id = invoq.createInvoice(client, QUSDC, 1_250e6, 0, 0, '{"v":1,"items":[]}');

        vm.startPrank(client);
        IERC20Approve(QUSDC).approve(address(invoq), 1_250e6);
        invoq.payInvoice(id);
        vm.stopPrank();

        assertEq(IERC20(QUSDC).balanceOf(merchant), 1_243_750_000); // 1,250 - 0.5%
        assertEq(IERC20(QUSDC).balanceOf(treasury), 6_250_000);
        assertEq(IERC20(QUSDC).balanceOf(address(invoq)), 0);
    }

    function test_fork_qusdcEscrowRelease() public {
        vm.prank(merchant);
        uint256 id = invoq.createInvoice(address(0), QUSDC, 500e6, 0, 7 days, "{}");

        vm.startPrank(client);
        IERC20Approve(QUSDC).approve(address(invoq), 500e6);
        invoq.payInvoice(id);
        assertEq(IERC20(QUSDC).balanceOf(address(invoq)), 500e6); // held
        invoq.releaseEscrow(id);
        vm.stopPrank();

        assertEq(IERC20(QUSDC).balanceOf(merchant), 497_500_000);
    }

    function test_fork_nativeQiePayment() public {
        vm.prank(merchant);
        uint256 id = invoq.createInvoice(address(0), address(0), 3 ether, 0, 0, "{}");
        vm.prank(client);
        invoq.payInvoice{value: 3 ether}(id);
        assertEq(merchant.balance, 2.985 ether);
    }
}

interface IERC20Approve {
    function approve(address spender, uint256 amount) external returns (bool);
}
