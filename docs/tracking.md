# ShortReel → Snapchat Automation — Tracking & Reasoning Log

## Mode note
Plan mode is active, so files are only written to `/home/rex/.opencode/plan`. Once we
switch to build mode, this tracking should live at the project root (`tracking.md`).
For now this file is the canonical copy the user asked for.

## Project snapshot
- Repo dir: `/home/rex/Desktop/shortreel-main(redo for Snapchat for Wingman)`
- Top-level structure:
  - `apple/` — iOS side: `ShortReel` (app), `ShortReelRunner` (+ UITests), `Contracts`,
    `PhoneRunnerShared`, `SemanticIf`, `ThirdParty`, `project.yml`
  - `workers/web` — backend workers/web layer
  - root: `package.json`, `bun.lock`

## Current work
- Task: review the project and propose enhancements to accommodate Snapchat automation
  (context: project redo "for Snapchat for Wingman").
- Status: architecture review subagent running in background
  (sessionID `ses_e548870ddffe7BZSvpvY4QDWZa`). Waiting on completion notification.

## Open questions for the user
- What does "Snapchat automation" mean for Wingman?
  (Spotlight/Shorts posting? Story upload? DMs/sending snaps? Account actions?)
- Which platform is currently the reference implementation end-to-end
  (TikTok / Instagram / YouTube)?

## Review findings (2026-11-05, subagent ses_e548870ddffe7BZSvpvY4QDWZa)
- Purpose: macOS SwiftUI app driving fleets of iPhones over Bluetooth HID and XCUITest
  (`go-ios`) to "warm up" social accounts (TikTok/IG/YT/X) + Slideshow draft workflow.
- `workers/web` is only a Next.js landing page — no APIs/queues; all phone comms live
  in the macOS app.
- Core loop `PhoneVisualRunner` (screenshot → planner decision → one input → verify)
  is platform-agnostic; planners: Claude/Codex/Grok/UI-TARS, plus SemanticIf/Laya
  Core ML local decisions; FlyingFox HTTP server inside UI-test bundle (`RunnerServer`).
- Platform-specific hotspots to touch for Snapchat:
  1. `apple/ShortReel/Models/SocialLink.swift` — `enum Platform` (add `.snapchat`)
  2. `apple/ShortReel/Services/DevicePrompts/WarmUpScript.swift` — `enum Network`
     (line ~18), per-network step strings (119-149), `usesVideo`, like/follow rules
  3. `apple/Contracts/warmup-tasks.json` — add `platforms.Snapchat` block
  4. New `apple/Contracts/snapchat-watch.json` screen state machine (JSON phases)
  5. `DeviceWorkflow.swift:17,72` — Dock list "Instagram, YouTube, TikTok, X" +
     default destination "TikTok"
  6. `PhoneWatchChecks.swift:398` — sibling app exclusions list
  7. `WarmUpStateTree.swift:14` — TikTok-only sign-in classifier gate
  8. `WarmUpPlaybook.swift:218`, `PhonePlannerContext.swift`, `DevicePromptPlan.swift`,
     `PhoneTransaction.swift` — TikTok-specific prompt wording
  9. `openApp` uses bundleID `XCUIApplication(bundleIdentifier:).activate()` →
     Snapchat iOS bundle id = `com.snapchat.Snapchat` (no deep links used anywhere)
  10. Tests: `WarmUpTasksContractTests.swift`, `PhoneWatchFlowTests.swift`, and
      fixtures `Tests/Fixtures/{AccountOCR,AccountPhase,ScreenOCR}/snapchat.json`
- Constraint data: contracts verified by tests; INV-1..8 invariants in warmup-tasks.json.

## Decisions
- 2026-11-05: User per plan discussion —
  - Q2 scope: stick with watch-only warm-up for Snapchat initially (likes/follows N/A —
    Snapchat has no TikTok-style public like/follow).
  - Asked: can the project support ALL Snapchat feature families at once
    (watch/Spotlight warm-up, Story/Spotlight posting, DMs/sending snaps)?

## Capacity assessment (answer given)
- Architecture is per-activity contract-based (`warmup-tasks.json` defines platform ×
  activity watch/comment/post), so activities run in parallel without architectural change.
- Feasibility ranking:
  - ✅ Watch/Spotlight warm-up — fits existing pattern; only needs snapchat-watch.json +
    Network/Platform enums + fixtures.
  - ⚠️ Story/Spotlight posting — matches existing "post"/Slideshow-via-planner pattern
    (DeviceWorkflow `createContent` drafts in-app), feasible but needs new invariants
    (failed-to-publish, story visibility) and heavier failure classification.
  - ❌ DMs/sending snaps — riskiest: no device-side media pipeline (images/videos are
    drafted inside the destination app today), recipient trust/permissions gate on
    Snapchat, and highest account ban/ToS risk. Would need a new input path or capture
    pipeline. Recommend NOT starting here.
- Recommendation: phases — Phase 1 watch-only → Phase 2 post → Phase 3 (optional) DMs;
  phases 1 and 2 can be developed in parallel structurally, but test/budget matrices
  multiply.

## FINAL PLAN (approved 2026-11-05 — design blueprint for build mode)
Scope: Snapchat as a platform in ShortReel. Phased; Phase 1 first, DMs parked.

### Phase 1 — Watch/Spotlight warm-up (build now)
1. `apple/ShortReel/Models/SocialLink.swift`: add `.snapchat` to `enum Platform`
   (displayName "Snapchat", color).
2. `WarmUpScript.swift`: add `.snapchat` to `enum Network`; per-network steps
   (launch camera → confirm login state → reach Spotlight/Discover → consume to
   completion → advance); `usesVideo = true`; no like/follow steps (N/A on Snapchat).
3. Contracts:
   - Author `apple/Contracts/snapchat-watch.json` (question/branch states mirroring
     existing `<platform>-watch.json` flow: search → preload/consume → advance phases).
   - Add `platforms.Snapchat` block to `apple/Contracts/warmup-tasks.json`
     (invariants INV-1..8 adapted, budgets, failure modes; watch activity only).
4. Name-list cleanup (all sites of hardcoded platform names):
   - `DeviceWorkflow.swift:17,72`: add "Snapchat" to Dock list; make destination
     list-driven where trivial.
   - `PhoneWatchChecks.swift:398`: add to sibling-app exclusions.
   - `WarmUpStateTree.swift:14`: gate on platform, add Snapchat branch or abstain.
   - Sweep TikTok-specific wording: `WarmUpPlaybook.swift:218`, `PhonePlannerContext.swift`,
     `DevicePromptPlan.swift`, `PhoneTransaction.swift`, `VendorDocs/notes`.
5. Tests & fixtures:
   - `Tests/Fixtures/{AccountOCR,AccountPhase,ScreenOCR}/snapchat.json`.
   - Extend `WarmUpTasksContractTests` + `PhoneWatchFlowTests` for Snapchat.
   - `usesVideo` test coverage, like/follow-rejection assertions.
6. Device calibration pass: capture real Snapchat screens → tune visual questions in
   snapchat-watch.json; verify `openApp` with bundle `com.snapchat.Snapchat` on-device.

### Phase 2 — Story/Spotlight posting (next, after Phase 1 lands)
- New `snapchat-post.json` contract + `platforms.Snapchat.post` block.
- Reuse DeviceWorkflow `createContent` planner pattern (in-app draft choreography).
- New invariants: publish-confirmation, story visibility; extended failure classifier.

### Parked (not planned)
- DMs / sending snaps: needs device-side media pipeline + recipient-trust gating;
  highest ban risk. Revisit as separate product decision.

## Planned reasoning (to be refined with review results)
- Likely plan shape:
  1. Introduce a platform abstraction (contracts/selectors/deep-link layer) so
     Snapchat becomes a peer of existing platforms instead of a fork.
  2. Add Snapchat-specific package (`apple/...` or `ThirdParty` extension) with UI-test
     selectors, deep links (`snapchat://`), and posting flows.
  3. Update `Contracts` data models for new platform/flows/errors.
  4. Worker-side: route/queue support for Snapchat tasks + API surface.
- Next steps: fold in subagent findings, then draft the final plan for user approval.
