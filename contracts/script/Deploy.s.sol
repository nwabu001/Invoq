// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {Invoq} from "../src/Invoq.sol";

/// Usage (key stays in your shell / keystore — never commit it):
///   forge script script/Deploy.s.sol --rpc-url qie --broadcast --account <keystore-name> --legacy
/// Env:
///   TREASURY  address that receives protocol fees (defaults to deployer)
///   FEE_BPS   protocol fee in basis points, max 100 (defaults to 0)
contract Deploy is Script {
    function run() external returns (Invoq invoq) {
        vm.startBroadcast();
        address treasury = vm.envOr("TREASURY", msg.sender);
        uint16 fee = uint16(vm.envOr("FEE_BPS", uint256(0)));
        invoq = new Invoq(treasury, fee);
        vm.stopBroadcast();
        console2.log("Invoq deployed at", address(invoq));
        console2.log("Treasury", treasury);
        console2.log("Fee bps", fee);
    }
}
