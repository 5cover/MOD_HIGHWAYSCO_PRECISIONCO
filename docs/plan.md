# Feasibility assessment plan: Highways & Co. QoL mod

## 1. Objective

Conduct a source-code-driven feasibility assessment for a minimal, maintainable quality-of-life mod implementing two features:

- Configurable Path tool, integrating the existing external path solver into the game.
- Automatic bridge/tunnel construction, generating economically efficient vertical profiles along new roads.

This is an investigation and design task, not an implementation task. Its outcome should be a technically grounded recommendation on what to implement, how to integrate it, and which compromises are justified.

The previous exhaustive functional specification remains a reference for the intended behavior and UX principles, not a list of implementation requirements.

## 2. Inputs

| Input | Purpose |
| --- | --- |
| Latest game build (minified) ~/repos/highways-and-co/0.50.5 | Establish the actual behavior and interfaces of the target game version |
| Older build ~/repos/highways-and-co/0.48.1 and a development version ~/repos/highways-and-co/0.48.1-dev | Understand the architecture, algorithms, data structures and construction pipeline through readable source code |
| Modding documentation docs/HOW_TO_MOD.MD | Establish officially supported extension mechanisms, APIs and limitations |
| Existing CLI Path solver repository ~/repos/hnc-re | Recover the solver algorithms, configuration options, assumptions, tests and implementation details |
| Path solver documentation, particularly ~/repos/hnc-re/docs | Recover previous reverse-engineering findings and their implications for geometry generation and vehicle performance |
| Previous functional specification docs/spec.md | Reference for desired functionality, UX and design principles |

Resolve the actual paths to these inputs before beginning the investigation.

Treat the latest build as authoritative regarding current game behavior. Use the development build to understand the implementation, but verify relevant findings against the latest build.

Treat documented modding interfaces as the preferred integration surface. The existence of an accessible internal function does not imply that it is a supported extension point.

## 3. Scope and priorities

The assessment should prioritize, in order:

1. Stability across game updates.
2. Use of officially supported modding interfaces.
3. Minimal coupling to game internals.
4. Practical usefulness during ordinary gameplay.
5. Fidelity to the originally envisioned functionality.
6. Implementation simplicity.

Substantial changes to the proposed features are acceptable if they significantly reduce implementation complexity or maintenance burden while preserving most of their practical value.

The mod should remain additive. It should not replace native algorithms, change road physics, bypass validation or introduce custom persistent road representations unless absolutely necessary.

### Explicitly out of scope

- Selection or modification of existing road segments.
- Additional inspection or information panels.
- Generalized measurement locking.
- Parallel road construction.
- Exact geometry duplication.
- Circular construction extensions.
- General-purpose geometry editing frameworks.
- Persistent geometric constraints.
- Automatic network or interchange optimization.

Do not build infrastructure for these deferred features merely because they might eventually be useful.

Making advanced roads easier to construct and reproduce is itself a partial solution to the Golden Route Problem. Non-destructive modification is therefore no longer a prerequisite.

## 4. Investigate the modding interface

Read the modding documentation before exploring potential internal integration mechanisms.

Establish whether the supported interface allows the mod to:

- Register a construction tool and associated toolbar button.
- Register configurable keyboard shortcuts.
- Display a settings modal using native or supported UI components.
- Access the selected road specification and elevation settings.
- Receive construction input, cursor positions and snapped endpoint information.
- Generate or supply custom road geometry.
- Display a native construction preview.
- Invoke native construction validation and cost estimation.
- Commit a road construction operation.
- Cancel construction and clear previews.
- Extend existing construction tools or the Height panel.
- Access road geometry, terrain, obstacles and clearance information.
- Observe relevant changes in game state.

For each capability, classify its availability:

| Classification | Meaning |
| --- | --- |
| Supported | Explicitly documented public modding interface |
| Exposed | Accessible but not documented as a stable interface |
| Internal | Requires coupling to implementation details |
| Invasive | Requires patching, interception or replacement of native behavior |
| Unavailable | No practical integration mechanism identified |

Distinguish between what is technically possible and what is advisable for a maintainable mod.

## 5. Explore the game codebase

Trace the relevant construction workflows from player input to committed road geometry.

Focus on the following subsystems:

| Subsystem | Investigation |
| --- | --- |
| Tool registration | Tool lifecycle, activation, deactivation and input handling |
| UI | Toolbar, modal dialogs, settings and keyboard shortcuts |
| Snapping | Endpoint positions, orientations, lane ends and junction attachment |
| Geometry generation | Straight, Curve, Freehand, Connect and Roundabout |
| Native alignment | Oriented control sections, biarc interpolation and subdivision |
| Construction preview | Candidate geometry, rendering, validation and lifecycle |
| Construction commit | Road creation, junction generation, costs and undo |
| Elevation | Height presets, slope generation and structural classification |
| Water crossings | Existing automatic bridge-generation behavior |
| Collision detection | Road footprints, crossing detection and vertical clearance |
| Vehicle performance | Curvature-dependent speed and road-class constraints |
| Cost model | Ground roads, bridges, tunnels, slopes and structural transitions |

For each relevant subsystem:

- Identify the entry points and data flow.
- Determine which functionality is accessible through the modding interface.
- Compare the development build with the latest minified build.
- Identify assumptions that could break following a game update.
- Determine whether native functionality can be reused without duplicating it.

Do not attempt to reverse-engineer unrelated parts of the game.

## 6. Path tool feasibility

### 6.1. Intended interaction

The preferred workflow is:

<svg height="110" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 110" width="100%">
<path d="M5 90H65 M235 25V0" stroke="#888" stroke-width="15"/>
<path d="M65 90C155 90 235 85 235 25" stroke="#3984dd" stroke-width="12" stroke-opacity=".6" fill="none"/>
<path d="M5 90H65C155 90 235 85 235 25V0" stroke="#ddd" stroke-width="1" stroke-dasharray="5 4" fill="none"/>
<circle cx="65" cy="90" r="4" fill="currentColor"/>
<circle cx="235" cy="25" r="4" fill="currentColor"/>
</svg>

_Activate Path tool Select start and destination using native snapping Path settings modal Configure solver parameters Search for solution Native construction preview Adjust settings and search again as necessary. Cancel Build Native construction commit_

The road must not be constructed until the player explicitly clicks Build in the modal.

Searching, changing parameters, previewing alternative solutions and canceling must not mutate the road network or affect construction costs.

### 6.2. Investigate the existing CLI solver

Explore the solver repository and its documentation thoroughly.

Determine:

- The mathematical problem it solves.
- Its objective function and optimization strategy.
- Supported path primitives and candidate families.
- Endpoint position and orientation requirements.
- Road-class-specific curvature constraints.
- Configurable parameters and their defaults.
- Numerical methods and external dependencies.
- Coordinate conventions and units.
- Computational complexity and expected search responsiveness.
- Existing tests and reference solutions.
- Known limitations and failure cases.
- Assumptions derived from reverse engineering the game.

Pay particular attention to `docs/`. Previous reverse-engineering findings should be reused rather than rediscovered unnecessarily, but their continued validity must be checked against the current game.

### 6.3. Assess solver rewriting

The solver should ultimately be rewritten in the language and runtime appropriate for the game's modding environment, rather than requiring the player to run an external CLI.

Preserve its algorithms and meaningful configuration options, not necessarily its existing software architecture.

Investigate:

- Whether equivalent numerical algorithms are practical in the target runtime.
- Whether external numerical dependencies need replacements.
- Whether solving can occur without blocking the game.
- Whether supported worker or asynchronous execution mechanisms exist.
- Whether an explicit Search action is preferable to automatic recalculation.
- How to establish numerical parity with the existing solver.
- How to keep the solver independent of game-specific integration code.

Identify a minimal interface between the solver and the game adapter.

The solver should ideally be independently testable without loading the game.

### 6.4. Assess geometry integration

Determine how solver output can become native road geometry.

Investigate whether the mod can:

- Supply oriented control sections directly.
- Supply geometric primitives such as straight lines and circular arcs.
- Reuse the game's native geometry-fitting functions.
- Supply a sequence of construction segments.
- Construct a complete candidate containing multiple primitives.

Verify whether the resulting native alignment preserves the solver's intended geometry and performance characteristics.

In particular, investigate whether native interpolation, lane offsets and sampling introduce deviations that invalidate cruising-speed curvature constraints.

Avoid recreating the game's entire geometry pipeline inside the mod.

### 6.5. Assess preview and modal integration

Determine whether a settings modal can coexist with an active native construction preview.

Investigate:

- Whether opening a modal suspends or cancels the construction tool.
- Whether the preview can remain visible while the modal is open.
- Whether the preview can be updated programmatically.
- Whether native validation can run without committing construction.
- Whether the camera remains usable while configuring a solution.
- Whether Build can invoke the native construction operation directly.
- Whether stale solutions can be invalidated when settings or relevant game state change.

The modal should expose useful solver parameters, search status and necessary validation feedback. No separate persistent information panel is required.

### 6.6. Evaluate Path tradeoffs

Consider alternative integration strategies rather than assuming the preferred interaction must be implemented exactly.

| Potential compromise | Reason to consider it |
| --- | --- |
| Explicit Search instead of continuous solving | Avoid performance and lifecycle complexity |
| Require snapped endpoints | Obtain reliable native endpoint poses |
| Restrict initial solver parameters | Reduce UI and numerical complexity |
| Restrict supported candidate families | Simplify conversion into native geometry |
| Use native preview followed by ordinary construction confirmation | Avoid unsupported modal-to-construction integration |
| Register Path as an extension of Connect | Avoid custom tool infrastructure if officially supported |
| Require a fixed road specification during solving | Simplify candidate invalidation |
| Reject candidates that cannot be represented faithfully | Avoid maintaining a custom geometry pipeline |

These are investigation candidates, not predetermined decisions.

The essential value of Path is eliminating the manual transfer of solutions from the external solver into the game.

## 7. Automatic bridge/tunnel feasibility

### 7.1. Intended interaction

The preferred behavior remains an optional automatic elevation mode associated with the existing height selection.

<svg height="65" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 65" width="100%">
<path d="M3 22H97" stroke="#888" stroke-width="1"/>
<path d="M3 19H15L35 50H65L85 19H97" stroke="#3984dd" stroke-width="4" fill="none"/>
<rect x="40" y="15" width="20" height="7" fill="#888"/>
</svg>

<svg height="65" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 65" width="100%">
<path d="M3 42H97" stroke="#888" stroke-width="1"/>
<path d="M3 39H97" stroke="#888" stroke-width="4"/>
</svg>

<svg height="65" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 65" width="100%">
<path d="M3 52H97" stroke="#888" stroke-width="1"/>
<path d="M3 49H15L35 15H65L85 49H97" stroke="#3984dd" stroke-width="4" fill="none"/>
<rect x="40" y="45" width="20" height="7" fill="#888"/>
</svg>

Height
Auto
Negative: underpass
Zero: native ground
Positive: overpass
With Auto disabled, native height selection remains unchanged.

The horizontal alignment is determined by the construction tool. Automatic elevation determines the vertical profile required to cross obstacles without unnecessary elevated or underground sections.

### 7.2. Investigate native automatic water bridges

This should be the first avenue of investigation.

Trace the existing automatic water-crossing implementation and determine:

- How the game detects the crossing interval.
- How it chooses bridge start and end positions.
- How it determines bridge elevation.
- How it generates approaches.
- How maximum grade is enforced.
- How it handles multiple water crossings.
- How bridge structures and costs are determined.
- Whether the implementation is reusable for non-water obstacles.
- Whether any part of it is exposed through supported modding interfaces.

The most maintainable solution may be a generalization of existing native behavior rather than an independent vertical optimization system.

Do not assume that the native water bridge algorithm actually minimizes construction cost. Establish its objective and limitations from the source.

### 7.3. Investigate vertical geometry and clearance

Determine how the game represents and validates:

- Elevation along a road.
- Maximum longitudinal grade.
- Transitions between ground, bridge and tunnel sections.
- Road intersections at different elevations.
- Road widths and crossing footprints.
- Clearance between stacked roads.
- Terrain and water interactions.
- Tunnel entrances and exits.
- Existing elevated or underground obstacles.
- Snapped endpoint elevations.

Establish whether the mod can obtain sufficient information through supported interfaces to generate valid vertical profiles.

In particular, determine whether native validation can be reused as a feasibility oracle instead of duplicating all clearance and structural rules.

### 7.4. Investigate construction costs

Recover the actual native cost model.

Determine whether cost depends on:

- Elevated or underground length.
- Absolute or relative elevation.
- Bridge supports.
- Tunnel depth.
- Structural transitions.
- Road class and width.
- Sloped versus level sections.
- Other relevant factors.

Assess whether the mod can evaluate candidate costs without constructing roads.

If exact native cost optimization requires excessive coupling to internal code, investigate simpler objectives that provide comparable practical results.

Distinguish between:

- Minimum-cost construction.
- Minimum necessary structural length.
- Minimum necessary elevation or depth.
- A simple valid profile using native maximum grades.

These objectives are not necessarily equivalent.

### 7.5. Assess vertical profile generation

Determine whether an automatic vertical profile can be applied to a horizontal alignment before native construction.

Investigate the feasibility of:

- One isolated road crossing.
- Multiple crossings along the same alignment.
- Curved horizontal alignments.
- Crossings at shallow angles.
- Elevated obstacles.
- Fixed endpoint elevations.
- Combined road and water crossings.
- Both overpasses and underpasses.

Determine whether automatic elevation can be composed with native construction tools and Path through a common supported interface.

Do not introduce a generalized road editing framework solely to achieve this composition.

### 7.6. Evaluate automatic elevation tradeoffs

| Potential compromise | Reason to consider it |
| --- | --- |
| Support only one crossing per construction | Greatly simplify vertical profile generation |
| Use native elevation presets | Avoid arbitrary-height structural behavior |
| Minimize bridge/tunnel length rather than exact cost | Avoid duplicating internal cost algorithms |
| Use maximum permitted grade for approaches | Simplify profile generation |
| Support only ground-level endpoints | Reduce boundary-condition complexity |
| Initially support only ground-level obstacles | Avoid complex stacked-road clearance calculations |
| Restrict support to Straight and Path | Avoid intercepting every native construction tool |
| Use a dedicated automatic crossing tool | Avoid modifying the Height panel or native tools |
| Apply automatic elevation only to Path-generated roads | Reuse the mod's own construction integration |
| Implement overpasses before underpasses | Reuse native water bridge behavior if tunnels require substantially different machinery |

A compromise that changes the UX substantially is acceptable if it removes a significant dependency on unstable internals.

The essential value is avoiding manual placement of bridge and tunnel approaches.

## 8. Investigate shared integration opportunities

Both features ultimately generate candidate road geometry and submit it to the native construction pipeline.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 38" width="100%" height="38px">
    <path d="M80 0V15H240V0 M160 15V33" stroke="currentColor" stroke-opacity=".5" stroke-width="1.5" fill="none"/>
    <path d="M155 28L160 34L165 28" stroke="currentColor" stroke-opacity=".5" fill="none"/>
  </svg>
```

_Path solver Horizontal geometry Automatic elevation Vertical geometry Minimal game integration adapter Native construction pipeline Preview · Validation · Cost · Build_

Investigate whether both features can reuse a small integration layer responsible for geometry conversion, preview, validation and construction.

This is a desirable architectural outcome, not a requirement to build a new abstraction layer.

If the officially supported APIs already provide these capabilities, use them directly.

Also investigate whether implementing Path first would make automatic elevation significantly easier, or whether the two features should remain independent.

## 9. Assess maintenance and update resilience

For every proposed integration strategy, identify its dependencies on the game.

Evaluate:

- Public API dependencies.
- Undocumented API dependencies.
- Internal functions and data structures.
- Minified identifiers.
- Runtime patches and method interception.
- Native UI structure.
- Geometry representation assumptions.
- Duplicated native algorithms.
- Save-format dependencies.

Compare the two available game builds to identify concrete examples of relevant implementation changes.

Determine which dependencies have already changed between builds and which integration strategies would have survived those changes.

Prefer strategies that fail safely when an expected capability is unavailable. A game update should ideally disable the affected mod feature rather than break ordinary construction.

Avoid relying on minified identifiers, brittle source-text patches or large copies of native implementation code wherever possible.

## 10. Compare integration strategies

For each feature, identify the realistic implementation alternatives discovered during the investigation.

Evaluate each using the following criteria:

| Criterion | Importance |
| --- | --- |
| Official modding support | Critical |
| Resistance to game updates | Critical |
| Native validation and accounting | Critical |
| Preservation of core gameplay utility | High |
| Implementation complexity | High |
| Maintenance burden | High |
| Preview fidelity | High |
| UX fidelity to original specification | Medium |
| Compatibility with other construction tools | Medium |
| Future extensibility | Low |

Do not favor a more extensible architecture merely because it could accommodate features from the previous specification.

A small, limited implementation that reliably solves the recurring gameplay problem is preferable to a comprehensive but fragile one.

Where necessary, recommend dropping or postponing an entire feature if no sufficiently stable integration mechanism exists.

## 11. Evidence and investigation methodology

All significant technical conclusions should be grounded in the supplied materials.

For each finding, record:

- Source file and relevant function, class or symbol.
- Applicable game build.
- Relevant modding documentation section.
- Observed behavior or implementation.
- Implications for the proposed feature.
- Remaining uncertainty.

Distinguish confirmed findings from inferred behavior and untested assumptions.

Use targeted static analysis and, where possible, isolated experiments to resolve important uncertainties. Small disposable feasibility probes are acceptable if necessary, but do not begin production implementation.

Do not modify the supplied game builds or the existing CLI solver repository.

Preserve useful new reverse-engineering findings in the assessment so that the subsequent implementation agent does not need to repeat the investigation.

## 12. Expected deliverable

Produce a feasibility assessment report with the following structure.

| Section | Required content |
| --- | --- |
| Executive conclusion | Whether each feature is worth implementing and under what conditions |
| Codebase overview | Relevant architecture and construction data flow |
| Modding capabilities | Supported interfaces and their limitations |
| Path solver assessment | Algorithm portability, geometry integration and UX feasibility |
| Automatic elevation assessment | Native reuse opportunities, vertical geometry and cost considerations |
| Version comparison | Relevant differences between the development and latest builds |
| Integration alternatives | Viable approaches and their tradeoffs |
| Recommended scope | Concrete functionality retained, simplified, deferred or rejected |
| Recommended integration | Minimal architecture and necessary game dependencies |
| Maintenance risks | Fragile assumptions and update-related risks |
| Open questions | Unresolved technical uncertainties and how to resolve them |
| Technical references | Source locations and documentation supporting the findings |

For each requested feature, provide an explicit conclusion using one of these classifications:

- Feasible through supported modding interfaces.
- Feasible with minor, acceptable internal dependencies.
- Feasible with substantial simplification.
- Technically feasible but insufficiently maintainable.
- Not currently feasible.

The report must recommend a concrete approach rather than merely enumerate possibilities.

## 13. Completion criteria

The assessment is complete when it establishes:

- Whether Path can be integrated without reproducing the native construction pipeline.
- Whether the existing solver can be rewritten faithfully in the modding runtime.
- Whether the preferred modal, native preview and explicit Build workflow is supported.
- Whether automatic bridge/tunnel construction can reuse native elevation functionality.
- Whether exact cost optimization is practical or should be replaced by a simpler objective.
- Which construction tools can support automatic elevation without invasive modifications.
- Whether the two features can share a minimal, stable integration mechanism.
- Which compromises offer the greatest reduction in maintenance burden for the least loss of gameplay utility.
- Whether implementation should proceed with both features, a reduced version of either, or only one.

The subsequent implementation plan should be based on these conclusions, not written in advance of them.

The guiding principle for this investigation is to find the smallest supported extension that removes the recurring manual work. The previous specification describes the desirable long-term experience; it should not create pressure to implement a generalized road editor now.
