# RC-1: OnePing playtest pass

Target: develop/v2 (Project Rebirth). Review on mobile, full-width desktop and installed PWA before release.

## Changes for retest

- Character creation, advancement and the displayed HP/MP maximum use a shared class/race calculation. Reproduce a Gawro Warrior with raw VIT 12 (effective 14): 32/32 starting HP.
- A newly entered class earns its own level-one Talent and starting-Technick selection. The registry now includes an initial verified selection of Corebook Talents for all six base classes and a subset of class bonus Technicks. Unverified historical prerequisites remain blocked.
- Equipment can be readied in either hand when eligible. Test two owned copies, replacing and unequipping, and rejection of two-handed weapons with an occupied off hand.
- Combat: attack and damage buttons per weapon; applicable skills, proficiency and Break penalties; explicit Power Attack, Rapid Strike, Rapid Shot and Mighty Strikes options; Dual Wield I–III penalty. Action/ammo/charge timing remains player/GM-managed. Other Technicks and Talent effects are not fully automated.
- Broken blocks character actions; session dice remain available as a generic tabletop roll tool. HP and recovery controls remain accessible.
- Dice count and optional explosions; per-die results; collapsible sticky session dice.
- Responsive width cap, wide-screen Combat/Skills mode, compact navigation overflow, skill list scroll behavior.
- Merchant has sticky gold and purchase feedback, type/value sorting, and armour caps/check penalties.
- Atlas setting has a clear positive label; disabled sourced entries are hidden in pickers and Codex. Owned abilities and unclassified entries are retained.
- Codex return-to-top action. Foundry export derives maximum HP/MP from the same engine.

## Pending before RC-1 release

- Complete audit of Corebook/Atlas ability registries and class-specific bonus lists (including advanced classes), prerequisites and special weapon interactions. Verify remaining Talents and Technicks before expanding automation.
- Existing legacy progression histories lack dated attribute/skill snapshots; do not invent historical values. Reconciliation remains necessary.
- Validate import and export against Rin's actual Foundry Actor fixtures; they were not attached to this request.
- Test with real browsers at 320, 375, 480, 768, 1440 and 2560 px and installed PWA. Run the entire CI test/build/typecheck suite before merging.
