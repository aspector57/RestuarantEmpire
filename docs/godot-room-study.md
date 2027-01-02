# The Pass · Godot feasibility study

**Recommendation** Keep the JavaScript simulation authoritative. Test Godot .NET as a client for one room. Keep the current desktop build available while measuring it. No migration decision yet.

## What exists

Reviewed expansion source at fbb3dbd and the C# project on claude/kind-wright-cjpcqc. The C# project targets .NET Standard 2.1. Company already models regions and restaurants. Restaurant has payroll, inventory, dining room and kitchen. SimulationRunner has its own clock, interrupts and service logic. These are useful references. Framework compatibility alone says nothing about matching today's saves or results. No verified equivalent of the entire current SIM interface in that code. Avoid running two sets of economics.

The current 36 core scripts expose 45 actions through [SIM](../web/core/sim.js). The test loads those scripts in page order without the page, browser storage or a DOM shim. It loads the expansion fixture, signs a Chicago lease, answers the first affordable choice when interrupted, closes service and checks cash and two restaurants after a JSON save round-trip. It does not test every action or prove full save parity.

## Reproduce

Run `python3 tools/room-replay/run.py` with .NET 10 and Node or macOS JavaScriptCore. The [test](../tools/room-replay/run.py) builds in a temporary directory. It reads the fixture without saving over it. The small C# replay reader is independent of the existing C# simulation and Godot. It consumes the event file twice, deduplicates by key within a service and checks occupancy while serving and settling bills.

| Chicago coffee counter | Events | Seated / paid parties | Plates served | Seatings without table IDs | Parties still seated after close |
| --- | ---: | ---: | ---: | ---: | ---: |
| As opened | 370 | 18 / 18 | 45 | 18 | 0 |
| Starter floor | 368 | 17 / 17 | 44 | 0 | 0 |

Measured on Mac with JavaScriptCore and .NET SDK 10.0.302. The first run had 364 events before close. Consume the six final events returned by SIM.close() or two parties remain. Use the returned order and stable keys. For an unplanned room, use visual seat assignments only. Applying starterFloorPlan changes the simulation, so do not silently attach one to a player's save. The test uses an internal helper to create the second fixture.

## Decision test

1. Replay the same planned room and recorded service in both renderers with identical assets, camera and lighting goals. Stage seating, cooking, plate delivery, payment and departure. Try one dropped tray and a manager decision. Confirm that a player can tell which table needs attention.
2. Test live communication separately. A packaged local JavaScript runtime must own time and saves. Send commands and event batches plus occasional SIM.room() snapshots. Test pause, fast-forward, interrupted service, reconnect, duplicate commands and reload. Compare final bills, cash, staff, guest history, day and open sites with the baseline. No simulation dependency on animation completion.
3. Measure launch time, memory and frame times on the same Mac at the same resolution. Time one content edit in each engine, such as changing a server's reaction. Require an offline desktop export and test a Windows build before committing to both platforms. Check runtime licensing, signing and packaging.
4. Inventory the HTML management screens, save storage and input work before any port. If Godot improves service readability or authoring enough to justify that cost and the live tests pass, expand one screen at a time. Otherwise continue the Three.js client.

Godot was unavailable locally. No engine launch, bridge latency, performance benchmark, export or existing C# gameplay parity is claimed.

[Godot C# requirements](https://docs.godotengine.org/en/stable/tutorials/scripting/c_sharp/c_sharp_basics.html) · [.NET compatibility](https://learn.microsoft.com/en-us/dotnet/standard/net-standard)
