# Precision & Co.: Functional specification

- [1. Scope and organization](#1-scope-and-organization)
  - [Design principles](#design-principles)
- [2. Precision: measurement, constraints and snapping](#2-precision-measurement-constraints-and-snapping)
  - [2.1. High-precision measurements](#21-high-precision-measurements)
  - [2.2. Complete angle measurements](#22-complete-angle-measurements)
  - [2.3. Numerical input](#23-numerical-input)
  - [2.4. Measurement locking](#24-measurement-locking)
  - [2.5. Minimum and maximum constraints](#25-minimum-and-maximum-constraints)
  - [2.6. Road-class-derived constraints](#26-road-class-derived-constraints)
  - [2.7. Reference measurements](#27-reference-measurements)
  - [2.8. Geometric snapping](#28-geometric-snapping)
  - [2.9. Geometry inspection](#29-geometry-inspection)
- [3. Selection: arbitrary continuous road spans](#3-selection-arbitrary-continuous-road-spans)
  - [3.1. Select an individual road section](#31-select-an-individual-road-section)
  - [3.2. Select a continuous span](#32-select-a-continuous-span)
  - [3.3. Select arbitrary subspans](#33-select-arbitrary-subspans)
  - [3.4. Adjust selection boundaries](#34-adjust-selection-boundaries)
  - [3.5. Select an entire loop](#35-select-an-entire-loop)
  - [3.6. Preserve internal connections](#36-preserve-internal-connections)
- [4. Shared editing model](#4-shared-editing-model)
  - [4.1. Apply a construction operation to an existing span](#41-apply-a-construction-operation-to-an-existing-span)
  - [4.2. Preserve unmodified geometry](#42-preserve-unmodified-geometry)
  - [4.3. Preserve or constrain endpoint poses](#43-preserve-or-constrain-endpoint-poses)
  - [4.4. Preview modification before applying](#44-preview-modification-before-applying)
  - [4.5. Compare existing and proposed properties](#45-compare-existing-and-proposed-properties)
  - [4.6. Bounded modification propagation](#46-bounded-modification-propagation)
  - [4.7. Atomic modification and undo](#47-atomic-modification-and-undo)
- [5. Path](#5-path)
  - [5.1. Construct an optimized connection](#51-construct-an-optimized-connection)
  - [5.2. Optimize an existing alignment](#52-optimize-an-existing-alignment)
  - [5.3. Automatic curvature requirements](#53-automatic-curvature-requirements)
  - [5.4. Configurable solver behavior](#54-configurable-solver-behavior)
  - [5.5. Constrain endpoints and headings](#55-constrain-endpoints-and-headings)
  - [5.6. Solver feedback](#56-solver-feedback)
  - [5.7. Optional intermediate constraints](#57-optional-intermediate-constraints)
- [6. Transform: exact reproduction and offsets](#6-transform-exact-reproduction-and-offsets)
  - [6.1. Exact geometry duplication](#61-exact-geometry-duplication)
  - [6.2. Horizontal parallel offset](#62-horizontal-parallel-offset)
  - [6.3. Vertical offset](#63-vertical-offset)
  - [6.4. Combined horizontal and vertical offset](#64-combined-horizontal-and-vertical-offset)
  - [6.5. Offset an existing alignment](#65-offset-an-existing-alignment)
  - [6.6. Centreline versus edge spacing](#66-centreline-versus-edge-spacing)
  - [6.7. Change duplicate road specification](#67-change-duplicate-road-specification)
  - [Transform interface summary](#transform-interface-summary)
- [7. Height: vertical profile management](#7-height-vertical-profile-management)
  - [7.1. Native elevation presets](#71-native-elevation-presets)
  - [7.2. Exact elevation input](#72-exact-elevation-input)
  - [7.3. Set a selected span to a fixed elevation](#73-set-a-selected-span-to-a-fixed-elevation)
  - [7.4. Constant grade](#74-constant-grade)
  - [7.5. Explicit grade](#75-explicit-grade)
  - [7.6. Smooth grade transitions](#76-smooth-grade-transitions)
  - [7.7. Automatic elevation: overpass](#77-automatic-elevation-overpass)
  - [7.8. Automatic elevation: underpass](#78-automatic-elevation-underpass)
  - [7.9. Optimize an existing elevation profile](#79-optimize-an-existing-elevation-profile)
  - [7.10. Change crossing direction](#710-change-crossing-direction)
  - [7.11. Automatic elevation semantics](#711-automatic-elevation-semantics)
  - [7.12. Height solver edge cases](#712-height-solver-edge-cases)
- [8. Circle: generalized circular construction](#8-circle-generalized-circular-construction)
  - [8.1. Native Roundabout mode](#81-native-roundabout-mode)
  - [8.2. Ordinary circle](#82-ordinary-circle)
  - [8.3. Partial circle: Arc](#83-partial-circle-arc)
  - [8.4. Tangent-start arc](#84-tangent-start-arc)
  - [8.5. Tangent fitting to reference roads](#85-tangent-fitting-to-reference-roads)
  - [8.6. Reuse an existing circular reference](#86-reuse-an-existing-circular-reference)
  - [8.7. Apply circular geometry to an existing span](#87-apply-circular-geometry-to-an-existing-span)
  - [8.8. Your triangular junction use case](#88-your-triangular-junction-use-case)
- [9. Cross-tool composition](#9-cross-tool-composition)
  - [9.1. Horizontal construction plus automatic elevation](#91-horizontal-construction-plus-automatic-elevation)
  - [9.2. Constraints plus any compatible tool](#92-constraints-plus-any-compatible-tool)
  - [9.3. Selection plus geometry operations](#93-selection-plus-geometry-operations)
  - [9.4. Sequential refinement](#94-sequential-refinement)
- [10. Consolidated interaction inventory](#10-consolidated-interaction-inventory)
- [11. Does each tool justify its existence?](#11-does-each-tool-justify-its-existence)
- [12. Interface organization](#12-interface-organization)
  - [Contextual visibility](#contextual-visibility)
- [13. Implementation requirements](#13-implementation-requirements)
  - [13.1. Shared geometry representation](#131-shared-geometry-representation)
  - [13.2. Shared operation pipeline](#132-shared-operation-pipeline)
  - [13.3. Native geometry validation](#133-native-geometry-validation)
  - [13.4. Geometric precision guarantees](#134-geometric-precision-guarantees)
  - [13.5. Local validation and performance](#135-local-validation-and-performance)
  - [13.6. Native compatibility](#136-native-compatibility)
- [14. Prioritization](#14-prioritization)
  - [Features explicitly deferred](#features-explicitly-deferred)
- [15. Acceptance scenarios](#15-acceptance-scenarios)
- [16. Final scope](#16-final-scope)


An additive quality-of-life mod for Highways & Co., focused on precise road construction, reproducible geometry and non-destructive road editing.

The mod should not make engineering decisions on behalf of the player unless explicitly requested. It should make expressing and executing those decisions easier.

The following specification distinguishes tools, interactions, and shared capabilities. A tool is justified when it introduces a genuinely different construction or editing paradigm. An interaction is an operation available within a tool or editing context. A shared capability is functionality available across multiple tools.

## 1. Scope and organization

The proposed mod consists of seven functional areas.

| Functional area | Purpose                                             | Integration            |
| --------------- | --------------------------------------------------- | ---------------------- |
| Precision       | Observe and constrain geometry                      | Universal              |
| Selection       | Identify arbitrary road spans                       | Extend Select          |
| Path            | Generate performance-optimized alignments           | New tool               |
| Transform       | Reproduce and offset existing geometry              | Extend Copy            |
| Height          | Specify and optimize vertical profiles              | Extend Height panel    |
| Circle          | Construct exact circular geometry                   | Extend Roundabout      |
| Editing         | Modify existing roads using construction operations | Shared editor behavior |

Only Path necessarily requires an entirely new construction tool.

The rest should extend existing tools, panels and interactions, provided the modding API permits doing so cleanly.

### Design principles

- Precision should come from input, not mouse dexterity.
- Constructing and modifying roads should share operations wherever meaningful.
- Changing one property should preserve unrelated properties.
- Existing native behavior should remain available and unchanged by default.
- All edits should obey native validation, costs, physics and progression restrictions.
- Specialized features should be omitted when a general interaction provides a comparably convenient solution.
- Invalid edits should never require destructive experimentation.

## 2. Precision: measurement, constraints and snapping

Precision is not a standalone tool. It is a shared capability of the road editor.

It addresses three different problems: insufficient information, insufficient input precision, and difficulty expressing geometric relationships.

### 2.1. High-precision measurements

Problem: numerical rounding conceals meaningful differences between nearly identical roads.

Interaction: all relevant geometric measurements display up to three decimal places, without unnecessary trailing zeroes.

| Quantity  |   Example |
| --------- | --------: |
| Length    | 125.375 m |
| Radius    |   199.8 m |
| Angle     |   24.925° |
| Elevation |    7.25 m |
| Grade     |    5.625% |
| Offset    |    12.5 m |

Display precision is configurable. Internal calculations retain native numerical precision.

Concrete use cases:

- Distinguishing a 199.75 m curve from a 199.85 m curve when the cruising threshold is 199.8 m.
- Reproducing dimensions obtained from an external solver.
- Comparing the lengths of alternative ramp configurations.
- Checking whether two independently constructed roads have the same grade.
- Verifying the geometry of a copied road.

This interaction is observational only. It never changes construction behavior.

### 2.2. Complete angle measurements

Problem: the game reports only one of the relevant intersection angles.

Interaction: display the angles between a proposed road and the relevant outgoing directions of the road it connects to.

<svg height="190" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 190" width="100%">
    <path d="M15 145H325 M170 145L95 20" stroke="#828282" stroke-width="26" fill="none"/>
    <path d="M15 145H325 M170 145L95 20" stroke="#ddd" stroke-width="1.2" stroke-dasharray="6 5" fill="none"/>
    <path d="M123 145A47 47 0 0 1 145.8 104.7" fill="none" stroke="#3984dd" stroke-width="2"/>
    <path d="M145.8 104.7A47 47 0 0 1 217 145" fill="none" stroke="#16a34a" stroke-width="2"/>
    <text x="109" y="106" font-size="12" fill="currentColor">59.036°</text>
    <text x="197" y="93" font-size="12" fill="currentColor">120.964°</text>
    <circle cx="170" cy="145" r="3.5" fill="currentColor"/>
</svg>

_Both angles are displayed simultaneously. Values are illustrative._

Applicable at both endpoints, during construction and inspection.

Concrete use cases:

- Designing asymmetric T-junctions.
- Checking entry and exit geometry without reversing the construction direction.
- Comparing merge angles between two ramps.
- Diagnosing an invalid junction.
- Designing junction connectors with sufficient space to turn.

For complex junctions, additional angles should appear on demand rather than cluttering the ordinary preview.

### 2.3. Numerical input

Problem: the mouse is an inefficient way to specify a known number.

Interaction: clicking an editable measurement opens a numerical input. The player enters a value and the preview adjusts accordingly.

For example, clicking the length of a Straight preview allows entering 150 m directly.

The supported measurements depend on the tool.

| Measurement         | Typical applicable tools       |
| ------------------- | ------------------------------ |
| Length              | Straight, Curve, Arc           |
| Heading             | Straight, Curve, Path          |
| Angular deflection  | Straight, Curve, Arc           |
| Radius              | Curve, Circle, Arc, Path       |
| Radius threshold    | Curve, Freehand, Connect, Path |
| Elevation           | All construction tools         |
| Grade               | All construction tools         |
| Horizontal offset   | Copy                           |
| Vertical offset     | Copy                           |
| Distance along road | Snapped endpoints, selection   |

Concrete use cases:

- Building a straight approach of exactly 125 m.
- Constructing a 45° highway bend.
- Setting the radius of a circular ramp to 199.8 m.
- Building a road at an elevation of 7.25 m.
- Positioning a junction exactly 80 m from another junction.

Numerical entry is a transient editing feature, not a persistent property attached to the road.

### 2.4. Measurement locking

Problem: adjusting one dimension often unintentionally changes another.

Interaction: a measurement can be locked to its current value or an explicitly entered value. Subsequent mouse movement changes the remaining unconstrained parameters.

{@body const [len,setLen]=DIL.useState("120")}
{@body const [angle,setAngle]=DIL.useState("45")}
{@body const [r,setR]=DIL.useState("199.8")}
{@body const [locks,setLocks]=DIL.useState([false,false,true])}
Illustrative measurement controls
{#each [{n:"Length",v:len,set:setLen,u:"m"},{n:"Deflection",v:angle,set:setAngle,u:"°"},{n:"Radius",v:r,set:setR,u:"m"}] as p,i}
{p.n}
{p.u}
setLocks(old=>old.map((v,j)=>j===i?!v:v))}>
{/each}
{locks.filter(Boolean).length} locked measurement(s). The active tool must satisfy these constraints when generating its preview.

Concrete use cases:

- Lock a straight road's length while adjusting its heading.
- Lock an arc's radius while adjusting its angular sweep.
- Lock the heading of a ramp while adjusting its attachment point.
- Lock the distance of an endpoint along another road while adjusting the approach.
- Lock the elevation while manipulating horizontal geometry.
- Lock the grade while determining where a slope ends.

Locks can be released independently.

If constraints become incompatible, the tool must not silently discard them. It should identify the conflict and allow the player to release or modify a constraint.

Not all measurements are independent. For a circular arc, radius, length and sweep are related:

$$
L=R\theta
$$

Locking two determines the third. The editor should account for such dependencies rather than expose misleading independent controls.

### 2.5. Minimum and maximum constraints

Problem: an exact value is often less useful than an acceptable bound.

Interaction: supported measurements can optionally be constrained by a minimum or maximum rather than exact equality.

{@body const [constraint,setConstraint]=DIL.useState("min")}
{@body const [value,setValue]=DIL.useState("199.8")}
Turning radius constraint
m
{constraint==="exact"?`Target radius = ${value} m`:constraint==="min"?`Minimum acceptable radius = ${value} m`:`Maximum acceptable radius = ${value} m`}

Concrete use cases:

- Require a highway curve to maintain cruising speed without forcing it to be unnecessarily tight.
- Limit the maximum grade to 6%, even if the road class permits 12%.
- Require a minimum clearance between parallel roads.
- Keep a connection below a specified length when working within a tight construction budget.
- Require an intersection angle to remain above a validity threshold.

This interaction is more general than a dedicated cruising-radius snapping feature.

A constraint must be supported by the active geometry generator. Unsupported constraints should not appear as functional controls.

### 2.6. Road-class-derived constraints

Problem: players should not need to memorize performance thresholds for each road type.

Interaction: a measurement can adopt a value derived from the selected road class or vehicle performance model.

For example, the minimum-radius field can use:

- A manually entered value.
- The minimum geometrically valid radius.
- The radius required for cruising speed.

Concrete use cases:

- Constructing ramps that do not introduce curvature-related speed restrictions.
- Changing the road class and automatically updating the relevant radius requirement.
- Comparing geometrically valid but performance-limited roads.
- Constraining Path without manually entering the solver's radius parameter.

This should use the game's actual speed calculations, including relevant lane-centre geometry, rather than a separate approximate road-speed table.

### 2.7. Reference measurements

Problem: exact numerical values are not always known, and manually transferring them between roads is tedious.

Interaction: select an existing road or control section as the reference for a compatible measurement.

For example, instead of entering a heading, pick another road and inherit its heading.

<svg height="170" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 170" width="100%">
  <path d="M25 67L220 20" stroke="#888" stroke-width="15"/>
  <path d="M120 144L315 97" stroke="#3984dd" stroke-width="12"/>
  <path d="M25 67L220 20 M120 144L315 97" stroke="#ddd" stroke-dasharray="6 4" stroke-width="1"/>
  <path d="M25 67H95 M120 144H190" stroke="currentColor" stroke-dasharray="4 3" opacity=".4"/>
  <path d="M59 67A34 34 0 0 0 58 59 M154 144A34 34 0 0 0 153 136" fill="none" stroke="#3984dd" stroke-width="2"/>
  <path d="M127 43L218 120" stroke="#3984dd" stroke-dasharray="4 4"/>
  <text x="30" y="94" fill="currentColor" font-size="12">Reference road</text>
  <text x="227" y="153" fill="currentColor" font-size="12">Matched heading</text>
</svg>

Concrete use cases:

- Match the heading of a remote highway.
- Reuse the radius of an existing circular ramp.
- Match the elevation of another bridge.
- Reproduce the grade of an existing approach.
- Build two geometrically related but asymmetric ramps.

The reference supplies a value at editing time. It does not create a permanent dependency between roads.

### 2.8. Geometric snapping

Problem: many desired road relationships are spatial rather than purely numerical.

Interaction: extend native snapping with additional geometric relationships.

| Snap                  | Concrete use case                                   |
| --------------------- | --------------------------------------------------- |
| Parallel heading      | Align a new collector road with an existing highway |
| Perpendicular heading | Create a precisely orthogonal crossing              |
| Heading increments    | Build 30°, 45° or 90° arrangements                  |
| Tangency              | Join an arc smoothly to an existing road            |
| Projected alignment   | Align disconnected junctions                        |
| Distance along road   | Position merges at exact longitudinal distances     |
| Elevation match       | Construct at the height of another road             |

Snaps should be visually identifiable and individually configurable.

They should assist normal cursor interaction without requiring permanent constraints. A player can optionally lock a snapped value when greater control is necessary.

### 2.9. Geometry inspection

Problem: measurements are useful only during construction, even though existing roads may contain unnoticed imperfections.

Interaction: hovering over or selecting an existing road exposes the same relevant measurements available during construction.

Information includes, where applicable:

- Road length and selected-span length.
- Endpoint positions, headings and elevations.
- Minimum and maximum curvature radius.
- Local and average grade.
- Intersection angles.
- Curvature-induced speed restrictions.
- Construction cost estimates.

For variable-curvature roads, minimum radius should be distinguished from local radius and constant circular radius.

<svg height="160" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 160" width="100%">
  <path d="M15 132H90C160 132 130 25 225 25H325" stroke="#888" stroke-width="17" fill="none"/>
  <path d="M15 132H90C160 132 130 25 225 25H325" stroke="#ddd" stroke-width="1.2" stroke-dasharray="6 5" fill="none"/>
  <circle cx="159" cy="65" r="5" fill="#c94c4c" stroke="white" stroke-width="1.5"/>
  <path d="M163 68L197 94" stroke="currentColor" opacity=".5"/>
  <rect x="194" y="84" width="136" height="51" rx="6" fill="#888" fill-opacity=".08" stroke="currentColor" stroke-opacity=".15"/>
  <text x="204" y="102" font-size="11" fill="currentColor">Minimum radius</text>
  <text x="204" y="119" font-size="13" fill="currentColor">187.625 m</text>
</svg>

Concrete use cases:

- Find the precise section of a ramp that limits vehicle speed.
- Verify that a Path-generated road survived native geometry fitting correctly.
- Identify where a bridge's slope is irregular.
- Check an old junction before duplicating its geometry.

A full network-wide performance overlay is optional and should not be required for the initial implementation.

## 3. Selection: arbitrary continuous road spans

Selection is the foundation of non-destructive editing. Without it, every operation would need its own mechanism for determining which roads it affects.

The native selection tool should gain a continuous-span selection mode.

### 3.1. Select an individual road section

Problem: modifying a road requires identifying the specific part that should change.

Interaction: click an existing section to select it using its native boundaries.

Concrete use cases:

- Inspect a particular curve.
- Change a short section's height.
- Duplicate a straight approach.
- Apply a different road class to one section.

This should remain the simplest selection interaction.

### 3.2. Select a continuous span

Problem: the road the player perceives as one route may consist of several underlying strokes or control sections.

Interaction: choose a start and end along connected road geometry. The editor highlights the continuous route between them.

<svg height="165" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 165" width="100%">
    <path d="M15 132H70C110 132 140 40 200 40H325" stroke="#888" stroke-width="17" fill="none"/>
    <path d="M15 132H70C110 132 140 40 200 40H325" stroke="#ddd" stroke-width="1" stroke-dasharray="6 5" fill="none"/>
    <path d="M70 132C110 132 140 40 200 40H276" stroke="#3984dd" stroke-width="17" fill="none"/>
    <path d="M70 132C110 132 140 40 200 40H276" stroke="#ddd" stroke-width="1" stroke-dasharray="6 5" fill="none"/>
    {#each [[15,132],[70,132],[200,40],[235,40],[325,40]] as p}
      <circle r="3" fill="#ddd"/>
    {/each}
    <circle cx="70" cy="132" r="6" stroke="#3984dd" stroke-width="2" fill="white"/>
    <circle cx="276" cy="40" r="6" stroke="#3984dd" stroke-width="2" fill="white"/>
    <text x="70" y="154" text-anchor="middle" fill="currentColor" font-size="12">Start</text>
    <text x="276" y="20" text-anchor="middle" fill="currentColor" font-size="12">End</text>
    <text x="193" y="110" text-anchor="middle" fill="currentColor" font-size="12">Continuous selection</text>
</svg>

_The selection may span multiple native road objects._

Concrete use cases:

- Select an entire highway ramp for Path optimization.
- Grade a bridge approach consisting of several road sections.
- Duplicate a long curved highway.
- Optimize the elevation of an entire overpass.

Where several routes exist between the selected endpoints, the player should disambiguate by selecting the intended branch or an intermediate road section.

The selection algorithm should not silently choose the shortest route when that route may be unintended.

### 3.3. Select arbitrary subspans

Problem: native road boundaries rarely coincide with the desired editing boundaries.

Interaction: selection endpoints can be placed at arbitrary stations along a road, including between existing control sections.

<svg height="120" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 120" width="100%">
  <path d="M15 65H325" stroke="#888" stroke-width="18"/>
  <path d="M15 65H325" stroke="#ddd" stroke-width="1" stroke-dasharray="6 5"/>
  <path d="M83 65H260" stroke="#3984dd" stroke-width="18"/>
  <path d="M83 65H260" stroke="#ddd" stroke-width="1" stroke-dasharray="6 5"/>
  {#each [15,120,225,325] as x}
    <circle cy="65" r="4" fill="currentColor"/>
  {/each}
  {#each [83,260] as x}
    <circle cy="65" r="7" stroke="#3984dd" stroke-width="2" fill="white"/>
  {/each}
  <text x="83" y="35" text-anchor="middle" font-size="11" fill="currentColor">23.5 m</text>
  <text x="260" y="35" text-anchor="middle" font-size="11" fill="currentColor">81.75 m</text>
  <text x="170" y="102" text-anchor="middle" font-size="11" fill="currentColor">Native section boundaries remain independent</text>
</svg>

Concrete use cases:

- Select exactly the middle of an excessively long bridge.
- Create a parallel road beginning 50 m after a merge.
- Flatten a particular portion of an approach.
- Copy a circular arc without copying an entire roundabout.
- Change the geometry between two arbitrary locations.

Necessary subdivision should be handled internally when applying the operation, not by requiring the player to insert control sections manually.

Subdivision must preserve the existing geometry within a verified numerical tolerance.

### 3.4. Adjust selection boundaries

Problem: selections themselves can suffer from the same imprecision as construction.

Interaction: drag selection endpoints, snap them to native boundaries or enter exact distances along the road.

Concrete use cases:

- Select precisely 100 m of highway.
- Expand a slope adjustment until sufficient transition length is available.
- Shorten a duplicated road without reconstructing the selection.
- Match the endpoints of two related road spans.

The selection should remain active while switching between compatible operations.

### 3.5. Select an entire loop

Problem: closed roads have no intuitive start and end.

Interaction: a closed continuous alignment can be selected as a whole.

Concrete use cases:

- Duplicate a circular road at another elevation.
- Inspect an entire ring's curvature.
- Offset a roundabout.
- Modify the road class of a complete circulating route.

For operations requiring a linear start and end, the player can choose a seam along the loop.

### 3.6. Preserve internal connections

Problem: a selected span may contain junctions whose geometry or topology must survive the modification.

Interaction: internal junctions are treated as protected attachment points by default.

Operations that cannot preserve those points must either reject the edit or explicitly request permission to change them.

Concrete use cases:

- Grade a road containing a side-road junction.
- Optimize a ramp containing an intermediate merge.
- Change the height of a collector road without disconnecting its exits.

The selection is not permission to automatically redesign every junction within it.

## 4. Shared editing model

The following interactions apply to multiple tools. They are what make construction and modification symmetric.

### 4.1. Apply a construction operation to an existing span

Problem: a road's construction method cannot easily be reapplied after placement.

Interaction: selecting an existing span and activating a compatible geometry tool initializes that tool using the selected geometry and its boundary conditions.

| Tool                | Result on existing selection                       |
| ------------------- | -------------------------------------------------- |
| Straight            | Refit as a straight alignment                      |
| Curve               | Adjust or regenerate horizontal curvature          |
| Freehand            | Reshape using freeform geometry where supported    |
| Connect             | Recompute a geometric connection                   |
| Path                | Recompute a performance-optimized connection       |
| Circle/Arc          | Refit using circular geometry                      |
| Height              | Modify vertical alignment                          |
| Road class selector | Change cross-section using native upgrade behavior |

Not every existing tool needs modification support immediately. However, the common editing model should make that extension possible.

Concrete use cases:

- Replace an imperfect ramp with a solver-generated ramp.
- Make an unnecessarily curved straight road genuinely straight.
- Reconstruct an existing bend as an exact circular arc.
- Change a tunnel to a bridge without losing its horizontal alignment.

### 4.2. Preserve unmodified geometry

Problem: changing an unrelated property can destroy hard-won precision.

Interaction: every operation declares which road properties it modifies. Other properties are preserved wherever compatible.

| Operation                | Changes                  | Preserves by default                 |
| ------------------------ | ------------------------ | ------------------------------------ |
| Horizontal refit         | Horizontal alignment     | Endpoint connections, cross-section  |
| Vertical profile         | Elevation and grade      | Horizontal alignment, cross-section  |
| Vertical offset          | Absolute elevation       | Horizontal alignment, relative grade |
| Road upgrade             | Cross-section            | Alignment                            |
| Exact copy               | Placement or duplication | Source geometry                      |
| Traffic direction change | Direction                | Geometric alignment                  |

This is the principal solution to the Golden Route Problem.

<svg height="145" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 145" width="100%">
    <path d="M15 117H80C147 117 167 26 235 26H325" stroke="#888" stroke-width="17" fill="none"/>
    <path d="M15 117H80C147 117 167 26 235 26H325" stroke="#c5a14a" stroke-width="2" fill="none"/>
    <text x="170" y="141" text-anchor="middle" font-size="11" fill="currentColor">Horizontal alignment preserved</text>
  </svg>

<svg height="115" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 115" width="100%">
    <path d="M12 48H328" stroke="#888" stroke-opacity=".35"/>
    <rect x="151" y="40" width="38" height="8" fill="#888"/>
    <path d="M15 46H65L115 91H225L275 46H325" stroke="#888" stroke-width="2.5" stroke-dasharray="5 4" fill="none"/>
    <path d="M15 46H100L139 15H201L240 46H325" stroke="#3984dd" stroke-width="5" fill="none"/>
    <text x="170" y="110" text-anchor="middle" font-size="11" fill="currentColor">Only the vertical profile changes</text>
  </svg>

Preservation should be verified against the resulting native alignment, not simply assumed because the same control points were supplied.

### 4.3. Preserve or constrain endpoint poses

Problem: modifying an alignment can break its connection to neighboring roads.

Interaction: endpoint positions and tangents are fixed by default when necessary to maintain existing connections.

Free endpoints can optionally be unlocked.

Concrete use cases:

- Refit a ramp without changing its merge and diverge positions.
- Optimize the curve between two existing highway sections.
- Regrade a road while retaining the elevations of its adjoining roads.
- Extend a dead-end road while preserving its starting connection.

The player should not need to manually reproduce the original endpoint coordinates and headings.

### 4.4. Preview modification before applying

Problem: experimentation risks damaging valuable existing geometry.

Interaction: edits operate on candidate geometry. The original roads remain intact until the edit is confirmed.

<svg height="155" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 155" width="100%">
  <path d="M12 125H72 M268 25H328" stroke="#888" stroke-width="15"/>
  <path d="M72 125C194 125 146 25 268 25" stroke="#888" stroke-width="13" stroke-opacity=".45" stroke-dasharray="7 5" fill="none"/>
  <path d="M72 125C126 125 193 25 268 25" stroke="#3984dd" stroke-width="13" fill="none"/>
  <circle cx="72" cy="125" r="5" fill="currentColor"/>
  <circle cx="268" cy="25" r="5" fill="currentColor"/>
  <rect x="15" y="10" width="10" height="7" fill="#888" opacity=".45"/>
  <text x="30" y="17" font-size="10" fill="currentColor">Existing</text>
  <rect x="15" y="25" width="10" height="7" fill="#3984dd"/>
  <text x="30" y="32" font-size="10" fill="currentColor">Proposed</text>
</svg>

Concrete use cases:

- Test whether a bridge can become a tunnel.
- Compare a solver-generated ramp with a manually built one.
- Experiment with different offsets.
- Determine whether an elevation adjustment is valid before committing.

Canceling the preview leaves the map unchanged.

### 4.5. Compare existing and proposed properties

Problem: it is difficult to know whether a modification is actually an improvement.

Interaction: when modifying existing geometry, relevant measurements include their changes relative to the original.

Illustrative modification preview
Existing
Proposed
Change
{#each [["Length","265 m","242 m","−23 m"],["Min. radius","167 m","201 m","+34 m"],["Travel time","11.8 s","8.71 s","−3.09 s"],["Cost","$340","$298","−$42"]] as r}
{#each r as v,i}
{v}
{/each}
{/each}

Concrete use cases:

- Determine whether a Path refit saves travel time.
- Check the financial benefit of shortening a bridge.
- Verify that grading does not alter horizontal curvature.
- Compare the cost of an overpass with an underpass.

Estimated unobstructed travel time must be distinguished from actual traffic-dependent journey time.

Construction cost differences should reflect native accounting, including any applicable rebuilding charges or refunds.

### 4.6. Bounded modification propagation

Problem: changing a selected span may require changes to neighboring road sections.

Interaction: automatically extend the affected region only as necessary to produce valid transitions, within defined limits.

<svg viewBox="0 0 340 145" width="100%">
  <path d="M12 85H328" stroke="#888" strokeWidth="8"/>
  <path d="M60 85L130 29H210L280 85" stroke="#3984dd" strokeWidth="6" fill="none"/>
  <path d="M130 29H210" stroke="#16a34a" strokeWidth="8"/>
  {#each [60,280] as x}
    <rect x={x-5} y="78" width="10" height="13" rx="2" fill="#777"/>
    <path d={`M${x-3.5} 78V74a3.5 3.5 0 0 1 7 0V78`} stroke="#777" strokeWidth="2" fill="none"/>
  {/each}
  <text x="170" y="15" textAnchor="middle" fill="currentColor" fontSize="11">Explicit selection</text>
  <text x="94" y="67" textAnchor="middle" fill="currentColor" fontSize="10">Transition</text>
  <text x="246" y="67" textAnchor="middle" fill="currentColor" fontSize="10">Transition</text>
  <path d="M60 101V108H280V101" stroke="currentColor" strokeOpacity=".6" fill="none"/>
  <text x="170" y="124" textAnchor="middle" fill="currentColor" fontSize="11">Affected region</text>
  <text x="60" y="140" textAnchor="middle" fill="currentColor" fontSize="10">Fixed</text>
  <text x="280" y="140" textAnchor="middle" fill="currentColor" fontSize="10">Fixed</text>
</svg>

Concrete use cases:

- Raise a short road section whose neighbors cannot immediately accommodate the new elevation.
- Lower a bridge deck and regrade its approaches.
- Convert a tunnel into an overpass.
- Apply a horizontal offset to an internal span while maintaining its endpoint connections, where supported.

Automatic propagation should stop at protected junctions, explicitly fixed points and a bounded search region.

If more extensive changes are needed, the player can manually expand the selection.

The editor must visibly distinguish the explicit selection from additional affected roads.

### 4.7. Atomic modification and undo

Problem: a complex edit may involve several native operations, any one of which could fail.

Interaction: apply the complete validated modification as one logical transaction.

Concrete use cases:

- Replace a ramp and reconnect its endpoints.
- Regrade a sequence of road sections.
- Duplicate and connect a continuous alignment.
- Shorten a bridge while adjusting its slopes.

Failure must leave the original network intact. Undo should restore the complete previous state.

This is not a separate user-facing tool, but an essential behavioral guarantee.

## 5. Path

Path is the flagship new construction tool.

It is justified because it introduces a distinct objective that the native tools do not provide: performance-oriented alignment generation.

Connect should remain unchanged.

### 5.1. Construct an optimized connection

Problem: the existing Connect solver may produce geometrically satisfactory connections that impose unnecessary speed restrictions.

Interaction:

1. Select Path and the road type.
2. Select the starting point.
3. Move to or select the endpoint.
4. Preview the solver-generated road.
5. Confirm construction.

Snapping supplies endpoint poses where available.

<svg height="205" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 205" width="100%">
  <path d="M15 165H85 M250 60V10" stroke="#888" stroke-width="18"/>
  <path d="M15 165H85 M250 60V10" stroke="#ddd" stroke-width="1" stroke-dasharray="6 5"/>
  <path d="M85 165H185Q250 165 250 100V60" stroke="#888" stroke-width="3" stroke-dasharray="6 4" fill="none"/>
  <path d="M85 165C160 165 250 132 250 60" stroke="#3984dd" stroke-width="11" stroke-opacity=".22" fill="none"/>
  <path d="M85 165C160 165 250 132 250 60" stroke="#3984dd" stroke-width="3" fill="none"/>
  <circle cx="85" cy="165" r="4.5" fill="currentColor"/>
  <circle cx="250" cy="60" r="4.5" fill="currentColor"/>
  <path d="M20 24H43" stroke="#888" stroke-width="3" stroke-dasharray="5 4"/>
  <text x="50" y="28" fill="currentColor" font-size="11">Geometric connection</text>
  <path d="M20 44H43" stroke="#3984dd" stroke-width="3"/>
  <text x="50" y="48" fill="currentColor" font-size="11">Performance-oriented path</text>
</svg>

<caption>Schematic distinction between fitting geometry and optimizing performance.</caption>

Concrete use cases:

- Construct a highway on-ramp that maintains cruising speed.
- Connect two roads with unfavorable relative headings.
- Generate an efficient curved connection without manually following CLI instructions.
- Construct a compact ramp that balances geometry and travel time according to the solver's objective.

### 5.2. Optimize an existing alignment

Problem: a manually constructed road may be nearly optimal but difficult to improve safely.

Interaction: select a continuous span and activate Path.

The solver uses the selected endpoints and required endpoint tangents.

Concrete use cases:

- Improve an existing highway ramp without moving its junctions.
- Replace a sequence of approximate manual curves.
- Correct a road that narrowly misses its cruising-speed threshold.
- Improve an old layout after changing road class.

This eliminates the need for a separate Refit tool.

### 5.3. Automatic curvature requirements

Problem: the appropriate turning radius depends on the selected road class and the game's speed model.

Interaction: Path derives its default curvature constraint from the selected road type.

The player may override it using numerical constraints.

Concrete use cases:

- Use different appropriate radii for streets, avenues and highways.
- Construct an intentionally slower but more compact urban connection.
- Require a radius slightly greater than the theoretical threshold.
- Experiment with alternate road types.

### 5.4. Configurable solver behavior

Problem: the mathematically fastest solution may not suit the player's intended layout.

Interaction: an optional Path settings popup exposes supported solver parameters without burdening the default workflow.

{@body const [radMode,setRadMode]=DIL.useState("auto")}
{@body const [customRad,setCustomRad]=DIL.useState("200")}
{@body const [maxLen,setMaxLen]=DIL.useState(false)}
{@body const [lengthLimit,setLengthLimit]=DIL.useState("1000")}
{@body const [allowLoop,setAllowLoop]=DIL.useState(false)}
Path settings
Objective
Minimum travel time
Minimum turning radius
Automatic: cruising-speed requirement
Custom radius
{#if radMode==="custom"}
m
{/if}
Limit total road length
{#if maxLen}
m
{/if}
Allow looping solutions
{setRadMode("auto");setCustomRad("200");setMaxLen(false);setLengthLimit("1000");setAllowLoop(false)}}>Reset defaults

<caption>Proposed settings; length limits and loop restrictions depend on the solver's capabilities.</caption>

I would initially retain one objective: minimum travel time.

Construction cost optimization for Path is not necessary to fulfill its purpose and introduces considerably more complexity.

### 5.5. Constrain endpoints and headings

Problem: the solver may have too much or too little freedom when endpoints are not snapped.

Interaction: use the common measurement-locking and reference-snapping system to specify endpoint headings.

Concrete use cases:

- Construct a ramp from an existing highway into an undeveloped area.
- End a new road parallel to a future highway.
- Connect to a manually specified orientation.
- Match the heading of a remote road.

This should not require a separate Path-specific heading interface.

### 5.6. Solver feedback

Problem: the player needs to distinguish an impossible connection from a solver that simply failed to find one.

Interaction: display the resulting minimum radius, expected curvature-related speed restrictions and any solver limitations.

Full cruising speed maintained
Required minimum radius
199.8 m
Actual minimum lane radius
201.25 m
Alignment length
284.725 m

No feasible candidate found
The current endpoint poses and radius constraint could not be satisfied by the solver.

The tool should not claim mathematical infeasibility unless the solver can establish it.

Concrete use cases:

- Diagnose why a short ramp cannot maintain cruising speed.
- Compare alternate endpoint locations.
- Determine which constraint needs relaxing.

### 5.7. Optional intermediate constraints

Problem: an unconstrained optimal connection might occupy space reserved for another road.

Interaction: optionally specify a waypoint or intermediate pose.

Concrete use cases:

- Route a ramp through a particular gap.
- Keep an alignment on the intended side of an interchange.
- Reserve space for a future parallel road.

This is a secondary extension. It is not essential for the initial Path integration.

General obstacle-aware global routing should also be deferred unless it can be implemented without turning Path into an automatic interchange designer.

## 6. Transform: exact reproduction and offsets

Transform extends the existing Copy functionality rather than introducing several specialized duplication tools.

Its primary purpose is preserving geometric information.

### 6.1. Exact geometry duplication

Problem: reproducing a curved road manually is lossy.

Interaction: select a continuous road span, activate Copy and create an independent duplicate preserving its geometry.

Concrete use cases:

- Reproduce a carefully optimized ramp elsewhere.
- Duplicate a sequence of precise curves.
- Copy part of a circular road.
- Retain a useful alignment while experimenting with alternatives.

Where possible, duplication should reuse native oriented control geometry rather than reconstructing it from sampled lane polylines.

The duplicate must not remain parametrically linked to the source.

### 6.2. Horizontal parallel offset

Problem: building parallel curved roads manually produces inconsistent separation and imperfect curvature.

Interaction: select a reference span and specify a signed horizontal offset.

{@body const [h,setH]=DIL.useState(12)}
<card gap={3}>
<svg viewBox="0 0 340 185" width="100%">
<path d="M15 145H85A100 100 0 0 0 185 45H325" stroke="#888" strokeWidth="11" fill="none"/>
{#if h!==0}
<path d={`M15 ${145-h}H85A${100-h} ${100-h} 0 0 0 ${185-h} 45H325`} stroke="#3984dd" strokeWidth="10" strokeOpacity=".8" fill="none"/>
{/if}
<path d={`M55 145V${145-h}`} stroke="currentColor" strokeWidth="1.3"/>
<text x="24" y={145-h-11} fontSize="11" fill="currentColor">{h} m</text>
<text x="245" y="171" fontSize="11" fill="currentColor">Plan view</text>
</svg>
<row><label>Horizontal offset</label><spacer/><text>{h} m</text></row>
<slider min={-30} max={30} step={1} value={h} onChange={setH}/>
</card>

For a circular source curve, the offset curve has the same centre but a different radius.

Concrete use cases:

- Construct dual-carriageway highways.
- Build parallel collector-distributor roads.
- Create closely aligned approach lanes.
- Duplicate one side of an asymmetric interchange at a different spacing.
- Build concentric circular roads.

For general curves, an exact offset may not be representable by the game's native biarc alignment. The result should therefore be fitted and checked against a stated tolerance.

The tool must detect collapsed radii, self-intersections and insufficient separation.

### 6.3. Vertical offset

Problem: manually tracing a route at another elevation loses its exact horizontal geometry.

Interaction: duplicate a selected alignment with a signed vertical offset and zero horizontal offset.

{@body const [v,setV]=DIL.useState(8)}
<card gap={3}>
<svg viewBox="0 0 340 175" width="100%">
<path d="M15 150H325" stroke="#888" strokeOpacity=".25"/>
<path d="M15 115H75L135 88H265L325 115" stroke="#888" strokeWidth="8" fill="none"/>
<g transform={`translate(0 ${-v*3})`}>
<path d="M15 115H75L135 88H265L325 115" stroke="#3984dd" strokeWidth="8" fill="none"/>
</g>
<path d={`M190 88V${88-v*3}`} stroke="currentColor" strokeWidth="1.2"/>
<text x="199" y={88-v*1.5+4} fontSize="11" fill="currentColor">{v} m</text>
<text x="16" y="165" fontSize="11" fill="currentColor">Side elevation</text>
</svg>
<row><label>Vertical offset</label><spacer/><text>{v} m</text></row>
<slider min={-15} max={15} step={0.5} value={v} onChange={setV}/>

  <caption>Horizontal geometry and relative grade are unchanged.</caption>
</card>

Concrete use cases:

- Construct a stacked highway.
- Build vertically aligned ramps.
- Reuse a route on a different level of a multi-level interchange.
- Preserve exact curve radii while creating a vertically separated road.

This directly addresses one form of the Golden Route Problem.

### 6.4. Combined horizontal and vertical offset

Problem: realistic multi-level arrangements often require both lateral and vertical separation.

Interaction: specify both offsets independently.

<svg height="185" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 185" width="100%">
  <path d="M20 146H320" stroke="#888" stroke-opacity=".3"/>
  <rect x="60" y="118" width="85" height="13" rx="2" fill="#888"/>
  <rect x="195" y="46" width="85" height="13" rx="2" fill="#3984dd"/>
  <path d="M102.5 118V90H237.5V59" fill="none" stroke="currentColor" stroke-dasharray="4 4" opacity=".6"/>
  <path d="M103 101H237 M103 96V106 M237 96V106" stroke="currentColor" stroke-width="1.3"/>
  <text x="170" y="114" text-anchor="middle" font-size="11" fill="currentColor">Horizontal offset</text>
  <path d="M301 52V124 M296 52H306 M296 124H306" stroke="currentColor" stroke-width="1.3"/>
  <text x="290" y="84" text-anchor="end" font-size="11" fill="currentColor">Vertical</text>
  <text x="290" y="96" text-anchor="end" font-size="11" fill="currentColor">offset</text>
</svg>

Concrete use cases:

- Stack carriageways with a lateral displacement.
- Create a raised collector road beside a highway.
- Reproduce a ramp above and beside another ramp.
- Build vertically separated roads while avoiding supports or neighboring structures.

There is no need for a dedicated stacked-road tool.

### 6.5. Offset an existing alignment

Problem: a well-designed road may need repositioning without being reconstructed.

Interaction: apply an offset to the selected geometry instead of duplicating it.

The common editing framework preserves the source's unaffected properties and validates the resulting connections.

Concrete use cases:

- Move a free-standing ramp sideways to create clearance.
- Raise a road while maintaining its existing slope profile.
- Shift a circular road inward.
- Reposition a collector lane relative to a main highway.

Connected endpoints require special care. They may need transition sections, explicit disconnection or permission to move. The mod must not silently relocate attached junctions.

For the initial implementation, modifying offsets could be limited to free-ended or otherwise compatible spans.

### 6.6. Centreline versus edge spacing

Problem: centreline separation is not always the quantity the player cares about.

Interaction: horizontal offset can be expressed as either centreline spacing or gap between road edges.

<svg height="130" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 130" width="100%">
  <rect x="50" y="25" width="65" height="92" rx="2" fill="#888"/>
  <rect x="207" y="25" width="85" height="92" rx="2" fill="#888"/>
  <path d="M82.5 25V117 M249.5 25V117" stroke="#ddd" stroke-width="1.3" stroke-dasharray="7 5"/>
  <path d="M82.5 12H249.5 M82.5 7V17 M249.5 7V17" stroke="#3984dd" stroke-width="1.5"/>
  <text x="166" y="9" text-anchor="middle" font-size="10" fill="currentColor">Centreline spacing</text>
  <path d="M115 73H207 M115 68V78 M207 68V78" stroke="currentColor" stroke-width="1.3"/>
  <text x="161" y="88" text-anchor="middle" font-size="11" fill="currentColor">Edge gap</text>
</svg>

Concrete use cases:

- Maintain a 2 m gap between roads of different widths.
- Create two carriageways with consistent median spacing.
- Change the duplicated road's lane count while maintaining its intended separation.

This is a parameter interpretation, not a distinct geometry operation.

### 6.7. Change duplicate road specification

Problem: a parallel road need not use the same road class or lane configuration as its source.

Interaction: the native road selector determines the duplicate's road specification, with the original specification available as the default.

Concrete use cases:

- Build a one-lane collector alongside a multi-lane highway.
- Duplicate a highway ramp as an avenue.
- Create a complementary carriageway with opposite traffic direction.
- Use an existing curve as the geometry reference for another road class.

Direction reversal should reuse native behavior wherever possible.

The resulting lane geometry and curvature-induced speed restrictions must be revalidated.

### Transform interface summary

{@body const [tm,setTm]=DIL.useState("copy")}
{@body const [sm,setSm]=DIL.useState("center")}
{@body const [oh,setOh]=DIL.useState("12")}
{@body const [ov,setOv]=DIL.useState("0")}
{@body const [rev,setRev]=DIL.useState(false)}
Transform selected span
Horizontal separation
m
Vertical offset
m
{#if tm==="copy"}
Reverse road direction
{/if}
{tm==="copy"?"Create an independent road":"Modify the selected road"} · {oh} m {sm==="center"?"centreline offset":"edge separation"} · {ov} m vertical offset

This single extended Copy interaction covers exact duplication, horizontal parallels, vertical parallels, combined offsets and geometric repositioning.

## 7. Height: vertical profile management

This functional area consolidates slope grading, sparse elevation, bridge shortening, tunnel conversion and elevation upgrades.

Rather than introducing a separate road tool, extend the native Height panel to control how elevation is distributed along the alignment.

The distinction is:

- Height specifies an elevation target.
- Profile determines how that target is achieved along the road.

### 7.1. Native elevation presets

The existing elevation selector remains unchanged in ordinary use.

Selecting a preset continues to produce native road construction behavior unless an additional profile mode is activated.

This preserves the game's familiar construction UX.

### 7.2. Exact elevation input

Problem: discrete elevation presets cannot express every useful height.

Interaction: enter an exact elevation using the shared numerical input system.

Concrete use cases:

- Construct a road at 7.25 m instead of an available preset.
- Match the height of an existing road's sloped section.
- Minimize unnecessary bridge height manually.
- Precisely stack multiple alignments.

This remains subject to native structural, terrain and clearance rules.

### 7.3. Set a selected span to a fixed elevation

Problem: changing a road from ground level to a bridge or tunnel requires rebuilding its horizontal geometry.

Interaction: select an existing span and choose an elevation preset or exact height.

The selected span becomes level at that target. The adjacent roads are regraded if necessary and permitted.

<svg height="130" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 130" width="100%">
  <path d="M10 100H330" stroke="#888" stroke-width="1" opacity=".5"/>
  <path d="M15 96H325" stroke="#888" stroke-width="5" stroke-dasharray="5 4"/>
  <path d="M15 96H60L115 25H225L280 96H325" stroke="#3984dd" stroke-width="5" fill="none"/>
  <path d="M115 25H225" stroke="#16a34a" stroke-width="7"/>
  <text x="170" y="14" text-anchor="middle" font-size="11" fill="currentColor">Selected elevation</text>
  <text x="170" y="118" text-anchor="middle" font-size="11" fill="currentColor">Automatic approach transitions</text>
</svg>

Concrete use cases:

- Raise an existing road to create clearance.
- Convert a ground-level section into a tunnel.
- Lower an unnecessarily tall bridge.
- Flatten a bridge deck.
- Correct the elevation of a previously constructed junction, where connections permit it.

This replaces the proposed elevation-specific Upgrade interaction.

### 7.4. Constant grade

Problem: individually placed segments create irregular slopes.

Interaction: select a span or define the endpoints of a new alignment, then distribute the elevation difference uniformly along its horizontal length.

<svg viewBox="0 0 340 165" width="100%">
  {#each [35,75,115] as y}<path d={`M15 ${y}H325`} stroke="currentColor" strokeOpacity=".08"/>{/each}
  <path d="M20 130H75L130 90L190 85L245 25H320" stroke="#888" strokeWidth="2.5" strokeDasharray="5 4" fill="none"/>
  <path d="M20 130L320 25" stroke="#3984dd" strokeWidth="4"/>
  {#each [0,1,2,3,4,5] as i}<circle cx={20+i*60} cy={130-i*21} r="3.5" fill="#3984dd"/>{/each}
  <circle cx="20" cy="130" r="4.5" fill="currentColor"/>
  <circle cx="320" cy="25" r="4.5" fill="currentColor"/>
  <text x="170" y="155" textAnchor="middle" fontSize="11" fill="currentColor">Uniform elevation change per metre of horizontal alignment</text>
</svg>

Concrete use cases:

- Even the slope of a curved highway ramp.
- Remove small intermediate flat sections from an approach.
- Smooth out manually assembled bridge approaches.
- Construct a uniformly sloped connection between two elevations.

The grade is calculated using horizontal distance along the alignment:

$$
g=100\frac{z*{\mathrm{end}}-z*{\mathrm{start}}}{L\_{\mathrm{horizontal}}}
$$

Existing endpoint elevations remain fixed by default.

### 7.5. Explicit grade

Problem: sometimes the player knows the desired slope rather than the desired endpoint elevation.

Interaction: enter or lock an exact grade.

The tool determines the compatible elevation or horizontal length from the remaining free parameters.

Concrete use cases:

- Build a 6% approach to a bridge.
- Extend a ramp until it reaches the required clearance.
- Match the grade of another road.
- Build several approaches with consistent slope.

This is the numerical-constraint system applied to the vertical profile rather than a new grading tool.

{@body const [grade,setGrade]=DIL.useState(6)}
{@body const [run,setRun]=DIL.useState(100)}
<card gap={3}>
<row><label>Grade</label><spacer/><text>{grade}%</text></row>
<slider min={-12} max={12} step={0.5} value={grade} onChange={setGrade}/>
<row><label>Horizontal length</label><spacer/><text>{run} m</text></row>
<slider min={20} max={250} step={5} value={run} onChange={setRun}/>
<svg viewBox="0 0 340 126" width="100%">
<path d="M24 64H316" stroke="#888" strokeOpacity=".4"/>
<path d={`M35 64L305 ${64-grade*3.5}`} stroke="#3984dd" strokeWidth="5"/>
<circle cx="35" cy="64" r="4" fill="currentColor"/>
<circle cx="305" cy={64-grade*3.5} r="4" fill="currentColor"/>
<path d={`M305 64V${64-grade*3.5}`} stroke="currentColor" strokeDasharray="4 3"/>
<text x="170" y="117" textAnchor="middle" fontSize="11" fill="currentColor">{run} m horizontal length</text>
</svg>

  <caption>Resulting elevation change</caption>
  <title size="2xl" tabularNums>{grade*run/100>0?"+":""}{Number((grade*run/100).toFixed(3))} m</title>
</card>

### 7.6. Smooth grade transitions

Problem: constant-grade sections can still produce abrupt transitions at their boundaries.

Interaction: generate an eased vertical profile between existing elevation and slope constraints, where the native geometry supports it.

<svg height="135" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 135" width="100%">
  <path d="M15 110H60L280 25H325" stroke="#888" stroke-width="2" stroke-dasharray="5 4" fill="none"/>
  <path d="M15 110H55C125 110 200 25 285 25H325" stroke="#3984dd" stroke-width="4" fill="none"/>
  <circle cx="55" cy="110" r="4" fill="currentColor"/>
  <circle cx="285" cy="25" r="4" fill="currentColor"/>
  <text x="170" y="130" text-anchor="middle" font-size="11" fill="currentColor">Gradual transition between different slopes</text>
</svg>

Concrete use cases:

- Remove abrupt changes between a flat bridge deck and an approach.
- Make manually assembled ramps visually consistent.
- Correct a wonky elevation profile involving several short sections.

This should be lower priority than constant grade. The game's vertical representation may not support genuinely smooth derivatives, in which case the operation should produce the best valid approximation rather than promise mathematical smoothness.

### 7.7. Automatic elevation: overpass

Problem: the player must manually determine where to begin and end a bridge.

Interaction: activate automatic elevation with a positive height direction. The editor finds a minimum-cost valid vertical profile along the proposed horizontal alignment.

The precise preset height is no longer the target; the positive selection expresses the intention to pass above relevant obstacles.

<svg height="100" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 100" width="100%">
    <path d="M12 85H328" stroke="#888" stroke-opacity=".5"/>
    <rect x="150" y="76" width="40" height="9" fill="#888"/>
    <path d="M140 40V85 M200 40V85" stroke="#999" stroke-width="2"/>
    <path d="M15 81H80L135 37H205L260 81H325" stroke="#3984dd" stroke-width="7" fill="none" stroke-linejoin="round"/>
  </svg>

_Ordinary bridge construction Automatic overpass profile_

Concrete use cases:

- Draw a highway ramp across another road without manually placing bridge approaches.
- Build the shortest economically appropriate bridge over a wide avenue.
- Cross several nearby roads with one continuous bridge if cheaper.
- Draw a curved bridge where the exact crossing station is hard to identify.
- Pass over an already elevated road using sufficient relative clearance.

The objective should be native construction cost, not necessarily minimum bridge length or minimum elevation independently.

### 7.8. Automatic elevation: underpass

Problem: there is no equivalent automatic tunnel construction for crossing existing roads.

Interaction: enable automatic elevation with a negative height direction.

The vertical solver generates an economically efficient valid underpass.

<svg height="120" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 120" width="100%">
  <rect x="10" y="32" width="320" height="80" fill="#888" fill-opacity=".08"/>
  <path d="M10 32H330" stroke="#888" opacity=".6"/>
  <rect x="149" y="22" width="42" height="10" fill="#888"/>
  <path d="M15 28H80L135 83H205L260 28H325" stroke="#3984dd" stroke-width="6" fill="none" stroke-linejoin="round"/>
  <path d="M135 100H205 M135 95V105 M205 95V105" stroke="currentColor" stroke-opacity=".5"/>
  <text x="170" y="115" text-anchor="middle" font-size="10" fill="currentColor">Necessary underground crossing</text>
</svg>

Concrete use cases:

- Pass beneath an existing highway.
- Create an underpass where an overpass would interfere with another elevated ramp.
- Cross below several neighboring roads.
- Build an economically efficient tunnel without manually finding portal positions.

Overpass and underpass are directions of the same vertical optimization operation, not separate tools.

### 7.9. Optimize an existing elevation profile

Problem: an existing bridge or tunnel may be unnecessarily expensive, but its horizontal alignment is too valuable to rebuild.

Interaction: select the existing span and apply automatic elevation.

The current horizontal alignment becomes a fixed input to the same vertical solver used during new construction.

Concrete use cases:

- Shorten your excessively long Brimham Cross bridge.
- Reduce an unnecessarily deep tunnel.
- Lower a bridge whose deck is higher than required.
- Consolidate several adjacent elevated sections into a cheaper profile.
- Eliminate redundant elevation where no obstruction requires it.

There is no separate Optimize Bridge interaction.

### 7.10. Change crossing direction

Problem: replacing a tunnel with a bridge currently requires reconstructing the entire route.

Interaction: select the existing crossing and apply automatic elevation in the opposite direction.

<svg height="150" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 150" width="100%">
  <path d="M12 75H328" stroke="#888" opacity=".4"/>
  <rect x="150" y="67" width="40" height="8" fill="#888"/>
  <path d="M15 72H80L135 124H205L260 72H325" stroke="#888" stroke-width="3" stroke-dasharray="5 4" fill="none"/>
  <path d="M15 72H80L135 25H205L260 72H325" stroke="#3984dd" stroke-width="6" fill="none"/>
  <text x="170" y="15" text-anchor="middle" font-size="11" fill="currentColor">Proposed bridge</text>
  <text x="170" y="143" text-anchor="middle" font-size="11" fill="currentColor">Existing tunnel</text>
</svg>

Concrete use cases:

- Replace an expensive tunnel with a cheaper bridge.
- Convert an overpass to an underpass to make room for another elevated road.
- Compare crossing alternatives without risking the original alignment.

This does not require an Invert Crossing tool. It is a normal application of automatic elevation.

### 7.11. Automatic elevation semantics

Your original sparse elevation concept is retained, with a clearer distinction between manual and automatic modes.

{@body const [automatic,setAutomatic]=DIL.useState(false)}
{@body const [height,setHeight]=DIL.useState("0")}
<card gap={3}>
<row align="center"><icon name="layers"/> Height<spacer/><checkbox checked={automatic} onChange={x=>{setAutomatic(x);if(x)setHeight(String(Math.sign(Number(height))))}}>Auto</checkbox></row>
<svg viewBox="0 0 320 105" width="100%">
<rect x="10" y="50" width="300" height="55" fill="#888" fillOpacity=".08"/>
<path d="M10 50H310" stroke="#888" strokeWidth="1"/>
{#each [0,1,2] as i}
<path d={`M${23+i*43} ${90-i*15}q9 -17 18 0Z`} stroke={automatic&&height==="-1"?"#3984dd":"#888"} strokeWidth="2" fill="none"/>
<path d={`M${210+i*43} ${44-i*14}H${230+i*43} M${214+i*43} ${44-i*14}V50 M${226+i*43} ${44-i*14}V50`} stroke={automatic&&height==="1"?"#3984dd":"#888"} strokeWidth="2" fill="none"/>
{/each}
<rect x={automatic?(height==="-1"?13:height==="1"?201:145):15+(Number(height)+3)\*44.2} y="4" width={automatic&&height!=="0"?104:24} height="96" rx="12" fill="#3984dd" fillOpacity=".12" stroke="#3984dd" strokeWidth="1"/>
</svg>
{#if automatic}
<segmented-control value={height} onChange={setHeight} options={[{"label":"Underpass","value":"-1"},{"label":"Ground","value":"0"},{"label":"Overpass","value":"1"}]}/>
{:else}
<segmented-control value={height} onChange={setHeight} options={[-3,-2,-1,0,1,2,3].map(x=>({label:x>0?`+${x}`:String(x),value:String(x)}))}/>
{/if}

  <caption>{automatic?(height==="0"?"Native ground construction.":height==="1"?"Find a minimum-cost valid overpass profile.":"Find a minimum-cost valid underpass profile."):"Use the selected native height preset."}</caption>
</card>

A configurable hotkey toggles automatic elevation.

Ground construction retains its native behavior, including automatic water bridges. Automatic mode must not unexpectedly turn ordinary at-grade intersections into overpasses.

When automatic elevation is enabled with a positive or negative direction, the tool interprets relevant unsnapped crossings as grade-separated unless the player explicitly requests an at-grade connection.

Snapped junction endpoints remain connection constraints.

### 7.12. Height solver edge cases

| Situation                       | Required behavior                                                   |
| ------------------------------- | ------------------------------------------------------------------- |
| Shallow crossing angle          | Account for the full road footprint                                 |
| Wide underlying road            | Maintain clearance over its entire width                            |
| Several adjacent obstacles      | Optimize their combined profile                                     |
| Existing elevated obstacle      | Use its actual vertical geometry                                    |
| Existing tunnel                 | Check underground clearance where relevant                          |
| Insufficient approach length    | Reject or allow explicit selection expansion                        |
| Different road classes          | Respect each affected section's maximum grade                       |
| No obstacle requiring elevation | Prefer the cheapest valid profile                                   |
| Existing junction within span   | Preserve the junction or reject incompatible changes                |
| Terrain conflict                | Respect native terrain and structural validation                    |
| Fixed endpoint elevation        | Preserve the connection                                             |
| Water crossing                  | Preserve native behavior or integrate it into the requested profile |

The solver operates along a known horizontal alignment. It is not a whole-map optimizer.

## 8. Circle: generalized circular construction

Extend the existing Roundabout tool without changing its ordinary behavior.

Its native implementation already generates circular arcs. The mod exposes that geometry separately from automatic intersection replacement and roundabout priority rules.

### 8.1. Native Roundabout mode

No behavioral changes by default.

The existing tool continues to create a marked one-way ring, trim roads, validate junction angles and configure traffic priority.

Precision improvements and optional direction controls may be added where compatible.

### 8.2. Ordinary circle

Problem: a circular road is useful even when it is not intended to function as a conventional roundabout.

Interaction: specify a centre and radius, then construct an ordinary closed circular road.

<svg height="175" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 175" width="100%">
  <circle cx="90" cy="82" r="58" stroke="#888" stroke-width="13" fill="none"/>
  <path d="M90 82H148" stroke="#3984dd" stroke-width="1.5"/>
  <circle cx="90" cy="82" r="3" fill="currentColor"/>
  <text x="118" y="75" text-anchor="middle" font-size="11" fill="currentColor">R</text>
  <circle cx="250" cy="82" r="58" stroke="#888" stroke-width="18" fill="none"/>
  <circle cx="250" cy="82" r="58" stroke="#ddd" stroke-width="1" fill="none" stroke-dasharray="5 4"/>
  <text x="90" y="164" text-anchor="middle" font-size="11" fill="currentColor">One-way circle</text>
  <text x="250" y="164" text-anchor="middle" font-size="11" fill="currentColor">Ordinary two-way circle</text>
</svg>

Concrete use cases:

- Create circular roads without automatically cutting through existing streets.
- Construct loops for unconventional junction designs.
- Create circular geometry that will be connected manually afterward.
- Build a two-way circular alignment where useful.

The tool should not introduce roundabout-specific priority metadata unless requested.

Ordinary closed-road representation must be supported by the native engine for this interaction to be feasible.

### 8.3. Partial circle: Arc

Problem: the Roundabout tool constructs an entire circle or nothing.

Interaction: define a circular reference and construct only the desired angular interval.

{@body const [sweep,setSweep]=DIL.useState(120)}
{@body const [cw,setCw]=DIL.useState(false)}
<card gap={3}>
<svg viewBox="0 0 340 190" width="100%">
<circle cx="170" cy="90" r="70" fill="none" stroke="currentColor" strokeOpacity=".17" strokeDasharray="5 4"/>
<path d={`M240 90A70 70 0 ${sweep>180?1:0} ${cw?1:0} ${170+70*Math.cos(sweep*Math.PI/180)} ${90+(cw?1:-1)*70*Math.sin(sweep*Math.PI/180)}`} stroke="#3984dd" strokeWidth="11" fill="none" strokeLinecap="butt"/>
<path d={`M240 90H170L${170+70*Math.cos(sweep*Math.PI/180)} ${90+(cw?1:-1)*70*Math.sin(sweep*Math.PI/180)}`} stroke="currentColor" strokeOpacity=".5" strokeDasharray="4 3" fill="none"/>
<circle cx="170" cy="90" r="3" fill="currentColor"/>
<circle cx="240" cy="90" r="4" fill="currentColor"/>
<text x="170" y="110" fontSize="13" textAnchor="middle" fill="currentColor">{sweep}°</text>
</svg>
<row><label>Angular sweep</label><spacer/><text>{sweep}°</text></row>
<slider min={5} max={355} step={1} value={sweep} onChange={setSweep}/>
<checkbox checked={cw} onChange={setCw}>Clockwise construction</checkbox>
</card>

Concrete use cases:

- Construct a cloverleaf ramp.
- Build an exact 45°, 90°, 180° or 270° bend.
- Create a circular slip road.
- Build the three missing circular sections inside your triangular junction.
- Construct part of a future ring without committing to its entire geometry.

This is the most important extension to Roundabout.

### 8.4. Tangent-start arc

Problem: specifying a centre manually is inconvenient when a curved road must start tangent to an existing road.

Interaction: choose a starting point and heading, specify the radius, and adjust the angular sweep.

<svg height="160" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 160" width="100%">
  <path d="M15 125H100" stroke="#888" stroke-width="15"/>
  <path d="M100 125A100 100 0 0 0 200 25" stroke="#3984dd" stroke-width="13" fill="none"/>
  <path d="M15 125H100 M100 125A100 100 0 0 0 200 25" stroke="#ddd" stroke-width="1" stroke-dasharray="6 5" fill="none"/>
  <path d="M100 125V25H200" stroke="currentColor" stroke-opacity=".5" stroke-dasharray="4 4" fill="none"/>
  <circle cx="100" cy="25" r="3.5" fill="currentColor"/>
  <circle cx="100" cy="125" r="4" fill="currentColor"/>
  <text x="110" y="82" font-size="11" fill="currentColor">R</text>
  <text x="112" y="40" font-size="11" fill="currentColor">90°</text>
</svg>

Concrete use cases:

- Construct an exact-radius exit ramp from a straight highway.
- Chain circular arcs of different radii.
- Reproduce step-by-step geometric construction instructions.
- Create constant-curvature bends without relying on Bézier approximations.

This is an alternate input method for Arc, not a distinct tool.

### 8.5. Tangent fitting to reference roads

Problem: manually positioning a circle so that it aligns with surrounding roads is extremely fiddly.

Interaction: add one or more road references as tangent constraints using the shared reference-snapping mechanism.

<svg viewBox="0 0 340 240" width="100%">
  <path d="M170 14L42 222H298Z" fill="none" stroke="#888" strokeWidth="13" strokeLinejoin="round"/>
  <path d="M170 14L42 222H298Z" fill="none" stroke="#ddd" strokeWidth="1" strokeDasharray="6 5"/>
  <circle cx="170" cy="150.5" r="71.5" stroke="#3984dd" strokeWidth="2" fill="#3984dd" fillOpacity=".05"/>
  {#each [[109.1,113],[230.9,113],[170,222]] as p}
    <path d={`M170 150.5L${p[0]} ${p[1]}`} stroke="#3984dd" strokeDasharray="4 3"/>
    <circle cx={p[0]} cy={p[1]} r="4.5" fill="#3984dd" stroke="white" strokeWidth="1"/>
  {/each}
  <circle cx="170" cy="150.5" r="3.5" fill="currentColor"/>
  <text x="170" y="140" textAnchor="middle" fontSize="11" fill="currentColor">Fitted centre</text>
</svg>

Supported combinations could include:

| Constraints               | Geometry determined        |
| ------------------------- | -------------------------- |
| Centre and reference road | Tangent radius             |
| Road and radius           | Candidate centre locations |
| Two roads and radius      | Candidate tangent circles  |
| Three roads               | Candidate fitted circles   |

Concrete use cases:

- Inscribe a circular reference within a triangular enclosure.
- Construct a constant-radius curve tangent to two approach roads.
- Fit a loop between existing highway alignments.
- Match circular geometry to a curved reference road.

For curved or finite reference roads, there may be multiple solutions or no solution. Cursor proximity can select among valid candidates.

Exact tangent fitting to three arbitrary curved references is a more advanced extension than ordinary tangent snapping and may be deferred.

### 8.6. Reuse an existing circular reference

Problem: several separately constructed arcs should share the same centre and radius.

Interaction: pick an existing circular arc to inherit its underlying circle, then select another angular interval.

<svg height="180" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 180" width="100%">
  <circle cx="170" cy="88" r="68" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="4 4" fill="none"/>
  <path d="M102 88A68 68 0 0 1 170 20" stroke="#888" stroke-width="11" fill="none"/>
  <path d="M238 88A68 68 0 0 1 170 156" stroke="#3984dd" stroke-width="11" fill="none"/>
  <circle cx="170" cy="88" r="3" fill="currentColor"/>
  <path d="M170 88H102 M170 88H238" stroke="currentColor" stroke-dasharray="4 3" opacity=".5"/>
  <text x="44" y="31" font-size="11" fill="currentColor">Existing arc</text>
  <text x="245" y="145" font-size="11" fill="currentColor">New arc</text>
  <text x="170" y="105" text-anchor="middle" font-size="11" fill="currentColor">Same centre</text>
</svg>

Concrete use cases:

- Construct several portions of a circle between existing roads.
- Complete an interrupted circular alignment.
- Reproduce the missing section of an existing circular road.
- Build geometrically related arcs without manually recovering their centres.

Only compatible circular geometry should be accepted as an exact reference. Variable-curvature roads cannot necessarily supply one unique circle.

This interaction is particularly important because it makes automatic integrated-circle generation less necessary.

### 8.7. Apply circular geometry to an existing span

Problem: a manually constructed bend may approximate a circle without maintaining constant curvature.

Interaction: select the span and apply Arc or Circle, subject to its boundary constraints.

Concrete use cases:

- Correct a hand-built cloverleaf loop.
- Convert a variable-curvature bend into a constant-radius bend.
- Replace several approximate segments with a precise arc.
- Adjust an existing circular road's radius where its connections permit it.

A circular arc cannot satisfy arbitrary endpoint positions and tangent directions. The operation must reject incompatible constraints rather than silently alter the circle or the connected roads.

### 8.8. Your triangular junction use case

The screenshots demonstrate why this generalized circle functionality is useful.

<svg height="150" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 150" width="100%">
        <path d="M80 5L8 138H152Z" stroke="#888" stroke-width="11" stroke-linejoin="round" fill="none"/>
        <circle cx="80" cy="94.9" r="43.1" stroke="#c94c4c" stroke-width="8" stroke-opacity=".55" fill="none"/>
      </svg>

<svg height="150" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 150" width="100%">
        <path d="M80 5L8 138H152Z" stroke="#888" stroke-width="11" stroke-linejoin="round" fill="none"/>
        <circle cx="80" cy="94.9" r="43.1" stroke="#3984dd" stroke-width="7" fill="none"/>
        {#each [[42.1,74.4],[117.9,74.4],[80,138]] as p}
          <circle r="4.5" fill="currentColor"/>
        {/each}
      </svg>

Native Roundabout: complete ring encounters incompatible shallow connections.
Generalized Circle: one shared circular reference, with independently constructed arcs.

A proposed workflow:

1. Establish a circular reference using the surrounding roads and tangent constraints.
2. Construct the first compatible circular section.
3. Reuse its centre and radius for the remaining sections.
4. Attach them using valid native merge and diverge behavior.

All newly constructed sections retain the desired circular geometry.

The complete traffic route may include short portions of the original roads, so it need not itself be a mathematically exact circle.

I would not initially implement a separate Integrated Circle mode that automatically decides which existing sections to retain, cut or reuse. The general Arc, reference and snapping interactions should be evaluated first.

If they reduce the operation to three straightforward constructions, the specialized automation is unnecessary.

## 9. Cross-tool composition

The preceding capabilities become substantially more useful when they can be combined.

The mod should support meaningful combinations without introducing tools named after each combination.

### 9.1. Horizontal construction plus automatic elevation

Problem: designing an efficient horizontal alignment and determining its bridge geometry are separate tasks that currently interfere with each other.

Interaction: use any compatible horizontal construction tool with automatic elevation enabled.

<svg height="155" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 155" width="100%">
    <path d="M15 76H325" stroke="#888" stroke-width="17"/>
    <path d="M75 143C75 87 255 83 255 10" stroke="#3984dd" stroke-width="12" fill="none"/>
    <path d="M128 97C154 87 188 76 215 58" stroke="#3984dd" stroke-width="20" stroke-opacity=".18" fill="none"/>
    <path d="M15 76H325" stroke="#ddd" stroke-width="1" stroke-dasharray="5 4"/>
    <text x="230" y="140" font-size="11" fill="currentColor">Horizontal alignment</text>
  </svg>

<svg height="95" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 95" width="100%">
    <path d="M10 75H330" stroke="#888" stroke-opacity=".4"/>
    <rect x="150" y="66" width="40" height="9" fill="#888"/>
    <path d="M15 72H85L135 25H205L255 72H325" stroke="#3984dd" stroke-width="5" fill="none"/>
    <text x="170" y="93" font-size="11" text-anchor="middle" fill="currentColor">Automatically generated vertical profile</text>
  </svg>

Concrete use cases:

- Path + automatic elevation: build a cruising-speed highway ramp that crosses another road.
- Straight + automatic elevation: create the cheapest valid straight overpass.
- Arc + automatic elevation: build a circular ramp that crosses an existing road.
- Offset + automatic elevation: reproduce an alignment and adapt its elevation to surrounding obstacles.

There should be no separate Optimized Bridge Path tool.

### 9.2. Constraints plus any compatible tool

Problem: construction modes are limited by their implicit degrees of freedom.

Interaction: apply numerical locks or reference constraints within the active tool.

Concrete use cases:

- Straight + locked length.
- Arc + locked radius.
- Path + minimum radius bound.
- Curve + locked endpoint heading.
- Copy + exact horizontal separation.
- Height + maximum grade.

Constraints provide a common interaction vocabulary rather than a collection of tool-specific shortcuts.

### 9.3. Selection plus geometry operations

Problem: improvements are currently available principally by constructing replacement roads.

Interaction: apply compatible construction and transformation operations directly to the selected span.

Concrete use cases:

- Select + Path to improve an existing ramp.
- Select + Height to shorten a bridge.
- Select + Constant Grade to repair a slope.
- Select + Arc to correct a circular bend.
- Select + Offset to reposition a road.
- Select + Copy to reproduce its exact geometry.

The operation determines what changes; the selection determines where.

### 9.4. Sequential refinement

Problem: a road that satisfies one objective may not yet satisfy another.

Interaction: allow the player to apply multiple independent operations in succession, preserving the result of earlier operations.

For example:

Construct a Path maintaining cruising speed.
Apply automatic elevation to cross an existing highway.
Select the result and duplicate it with a horizontal offset.
Change the duplicate's road class and traffic direction.
Apply a constant-grade profile to its approach.

Each operation must preserve properties that it does not need to change.

A full parametric editing history is not required. Ordinary validated transactions and undo are sufficient.

## 10. Consolidated interaction inventory

This is the complete proposed player-facing interaction set, excluding purely internal implementation mechanisms.

| ID  | Interaction                           | Functional area | Primary purpose                                |
| --- | ------------------------------------- | --------------- | ---------------------------------------------- |
| P01 | Read precise measurements             | Precision       | Avoid rounding ambiguity                       |
| P02 | Read all relevant intersection angles | Precision       | Understand connection geometry                 |
| P03 | Enter an exact measurement            | Precision       | Eliminate mouse fiddling                       |
| P04 | Lock a measurement                    | Precision       | Preserve one dimension while adjusting another |
| P05 | Specify a minimum or maximum          | Precision       | Express acceptable bounds                      |
| P06 | Adopt road-derived thresholds         | Precision       | Express performance requirements               |
| P07 | Pick a reference measurement          | Precision       | Reuse existing geometry values                 |
| P08 | Snap to geometric relationships       | Precision       | Align related roads                            |
| P09 | Inspect existing geometry             | Precision       | Diagnose imperfections                         |
| S01 | Select a native section               | Selection       | Simple local editing                           |
| S02 | Select a connected span               | Selection       | Operate across section boundaries              |
| S03 | Select arbitrary subspans             | Selection       | Precise editing extent                         |
| S04 | Adjust selection boundaries           | Selection       | Refine affected geometry                       |
| S05 | Select an entire loop                 | Selection       | Operate on closed roads                        |
| S06 | Preserve internal attachments         | Selection       | Protect junction topology                      |
| E01 | Apply a geometry tool to a selection  | Editing         | Construction/modification symmetry             |
| E02 | Preserve unrelated properties         | Editing         | Prevent golden-route loss                      |
| E03 | Preserve or unlock endpoint poses     | Editing         | Control boundary conditions                    |
| E04 | Preview changes                       | Editing         | Safe experimentation                           |
| E05 | Compare before and after              | Editing         | Evaluate modifications                         |
| E06 | Expand the affected region            | Editing         | Accommodate necessary transitions              |
| E07 | Commit, cancel or undo atomically     | Editing         | Prevent partial destructive edits              |
| A01 | Construct an optimized path           | Path            | Integrate the external solver                  |
| A02 | Optimize a selected path              | Path            | Improve existing alignments                    |
| A03 | Derive curvature requirements         | Path            | Maintain appropriate cruising speed            |
| A04 | Configure solver parameters           | Path            | Control permissible solutions                  |
| A05 | Constrain endpoint headings           | Path            | Specify connection poses                       |
| A06 | Inspect solver results and failures   | Path            | Understand performance and feasibility         |
| A07 | Specify intermediate constraints      | Path            | Control routing through an area                |
| T01 | Duplicate exact geometry              | Transform       | Reproduce valuable alignments                  |
| T02 | Apply horizontal offset               | Transform       | Create parallel roads                          |
| T03 | Apply vertical offset                 | Transform       | Create stacked roads                           |
| T04 | Combine offsets                       | Transform       | Multi-level parallel arrangements              |
| T05 | Offset existing geometry              | Transform       | Reposition roads                               |
| T06 | Specify centreline or edge spacing    | Transform       | Control separation                             |
| T07 | Change duplicate road specification   | Transform       | Create related but different roads             |
| H01 | Use native elevation presets          | Height          | Preserve native construction                   |
| H02 | Enter exact elevation                 | Height          | Remove preset limitations                      |
| H03 | Set uniform elevation                 | Height          | Change existing road heights                   |
| H04 | Generate constant grade               | Height          | Even irregular slopes                          |
| H05 | Specify exact grade                   | Height          | Control vertical alignment numerically         |
| H06 | Ease grade transitions                | Height          | Smooth abrupt slope changes                    |
| H07 | Generate automatic overpass           | Height          | Minimize bridge cost                           |
| H08 | Generate automatic underpass          | Height          | Minimize tunnel cost                           |
| H09 | Optimize an existing profile          | Height          | Shorten or simplify crossings                  |
| H10 | Change crossing direction             | Height          | Replace tunnels with bridges and vice versa    |
| H11 | Toggle automatic elevation            | Height          | Switch between native and optimized behavior   |
| C01 | Use native Roundabout                 | Circle          | Preserve existing behavior                     |
| C02 | Construct an ordinary circle          | Circle          | Separate geometry from traffic rules           |
| C03 | Construct a partial circle            | Circle          | Build exact circular sections                  |
| C04 | Construct a tangent-start arc         | Circle          | Make precise constant-radius bends             |
| C05 | Fit circles to references             | Circle          | Avoid manual positioning                       |
| C06 | Reuse a circular reference            | Circle          | Construct geometrically related arcs           |
| C07 | Refit an existing circular span       | Circle          | Correct approximate geometry                   |

Some rows represent shared behavior rather than independent buttons. The inventory intentionally describes what the player can accomplish, not how many controls must exist.

## 11. Does each tool justify its existence?

Applying your criterion that a tool should support multiple useful interactions:

| Tool or panel      | Independent uses                                                                        | Justification                          |
| ------------------ | --------------------------------------------------------------------------------------- | -------------------------------------- |
| Select             | Inspection, span editing, duplication, optimization, grading                            | Essential shared infrastructure        |
| Path               | New connections, existing refits, constrained performance optimization                  | Distinct solver and objective          |
| Copy/Transform     | Exact copies, horizontal parallels, vertical parallels, combined offsets, repositioning | General geometry transformation        |
| Height             | Exact elevations, leveling, constant grade, smoothing, automatic crossings              | General vertical alignment management  |
| Circle             | Roundabouts, ordinary circles, partial arcs, tangent bends, reference fitting           | General circular geometry construction |
| Precision controls | Observation, numerical input, equality constraints, bounds, references                  | Universal editor extension             |

Conversely, the following specialized tools should not exist as standalone tools.

| Rejected standalone tool   | Replacement                                        |
| -------------------------- | -------------------------------------------------- |
| Parallel Road              | Copy with horizontal offset                        |
| Vertical Parallel          | Copy with vertical offset                          |
| Road Refit                 | Apply Path to selection                            |
| Bridge Shortener           | Apply automatic overpass profile                   |
| Tunnel Shortener           | Apply automatic underpass profile                  |
| Tunnel-to-Bridge           | Change automatic elevation direction               |
| Slope Grader               | Constant-grade Height mode                         |
| Elevation Upgrade          | Height applied to selection                        |
| Radius Matching            | Reference measurement and locking                  |
| Circle Completion          | Reuse circular reference and Arc                   |
| Straightener               | Straight applied to selection                      |
| Node Insertion             | Internal subdivision for span editing              |
| Distance Measurement       | Universal inspection                               |
| Full Integrated Roundabout | Arc construction and tangent references, initially |

This removes a substantial amount of conceptual and interface duplication.

## 12. Interface organization

The game already has a compact UI. The mod should avoid creating a secondary editor that visually competes with it.

<svg height="158" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 158" width="100%">
      <path d="M-5 127H345 M79 -8C79 77 84 127 158 127 M205 -8C205 35 270 65 345 65" stroke="#5d625f" stroke-width="19" fill="none"/>
      <path d="M-5 127H345 M79 -8C79 77 84 127 158 127 M205 -8C205 35 270 65 345 65" stroke="#c3c4b8" stroke-width="1" stroke-dasharray="5 4" fill="none"/>
      <path d="M80 40C84 105 165 75 218 127" stroke="#9bc6ed" stroke-width="12" fill="none"/>
      <circle cx="80" cy="40" r="4.5" fill="#fff"/>
      <circle cx="218" cy="127" r="4.5" fill="#fff"/>
      <rect x="130" y="22" width="128" height="53" rx="8" fill="#f3f4ed"/>
      <text x="139" y="37" font-size="10" fill="#30352d">R ≥ 199.8 m</text>
      <text x="139" y="51" font-size="10" fill="#30352d">L 284.725 m</text>
      <text x="139" y="65" font-size="10" fill="#30352d">Cruising speed</text>
      <path d="M241 31h7v7h-7z M242 31v-3a2.5 2.5 0 0 1 5 0v3" stroke="#30352d" stroke-width="1" fill="none"/>
    </svg>

_{#each ["minus","spline","circle","corner-up-right","activity","waypoints","route"] as n} {/each} Street Avenue Highway {#each [1,2,3,1,2,4] as n,i} {/each} Height Auto {#each ["mouse-pointer-2","square","wrench","layers","copy","pipette","paint-roller"] as n} {/each} Conceptual interface based on your screenshots. The new persistent construction button is Path; other controls extend existing panels or appear contextually._

### Contextual visibility

| Context                     | Controls shown                       |
| --------------------------- | ------------------------------------ |
| Ordinary construction       | Existing native controls             |
| Active construction preview | Relevant measurements and locks      |
| Path selected               | Optional solver settings             |
| Existing span selected      | Compatible operations and inspection |
| Copy active                 | Offset and duplication controls      |
| Circle active               | Circular construction mode           |
| Height expanded             | Vertical profile controls            |
| Invalid candidate           | Relevant validation explanation      |

The mod should not display every possible parameter simultaneously.

A player who does not use numerical constraints, offsets or automatic elevation should experience almost exactly the native road construction workflow.

## 13. Implementation requirements

These are not additional features. They are requirements needed to make the specified interactions reliable.

### 13.1. Shared geometry representation

The mod needs a transient representation of a candidate road span that can describe:

- Horizontal alignment.
- Vertical profile.
- Cross-section and road specification.
- Endpoint poses.
- Internal protected attachment points.
- Source geometry when modifying existing roads.
- Active constraints.
- Explicit selection and permitted affected region.

It should work with both newly planned roads and existing native road geometry.

This need not become a new persistent road format.

### 13.2. Shared operation pipeline

New road preview or existing span
Boundary conditions and constraints
{#each ["Native geometry generator","Path solver","Offset transformation","Vertical profile solver"] as n}
{n}
{/each}
Candidate native road geometry
Native alignment and lane compilation
Geometry, topology and cost validation
Preview and atomic commit

The key requirement is that construction and modification use the same candidate-generation operations, while their commit mechanisms may differ.

### 13.3. Native geometry validation

The mod should distinguish between:

- The mathematical alignment requested by the player.
- The fitted native oriented control sections.
- The biarc-interpolated road alignment.
- The sampled lane-centre paths.
- The geometry actually evaluated by the vehicle speed model.

This matters particularly for Path, exact measurement constraints, offset curves and geometry-preserving subdivisions.

A solver returning a 199.8 m radius is insufficient if the compiled lane geometry contains a tighter restriction.

### 13.4. Geometric precision guarantees

Different operations require different guarantees.

| Operation                  | Intended guarantee                                          |
| -------------------------- | ----------------------------------------------------------- |
| Exact copy                 | Preserve source native geometry where representable         |
| Vertical offset            | Preserve horizontal alignment                               |
| Vertical grading           | Preserve horizontal alignment                               |
| Circular arc               | Preserve constant-radius reference geometry                 |
| Horizontal offset          | Preserve requested separation within tolerance              |
| Path                       | Satisfy supported performance constraints after compilation |
| Arbitrary span subdivision | Preserve geometry within tolerance                          |
| Numerical lock             | Satisfy the specified measurement within tolerance          |

Three decimal places of display precision do not automatically imply a universal millimetre-level geometric accuracy guarantee.

The mod should distinguish numerical formatting from actual achievable accuracy.

### 13.5. Local validation and performance

Interactive editing must remain responsive.

For expensive operations:

- Restrict validation to the proposed geometry and its relevant surroundings.
- Cache results associated with unchanged endpoints and road specifications.
- Recompute solver candidates when meaningful input changes occur.
- Discard stale preview results when input changes.
- Perform complete required validation before committing.

For elevation changes, bounded propagation prevents hovering over one segment from causing a whole-network recalculation.

The mod should favor stable previews over rapid switching between almost equivalent solver solutions.

### 13.6. Native compatibility

The mod should preserve:

- Existing construction tools and shortcuts.
- Level-specific road restrictions.
- Road costs and accounting.
- Collision and clearance requirements.
- Maximum grades.
- Lane topology.
- Traffic direction and priority semantics.
- Save compatibility wherever possible.
- Native undo behavior.

The mod should not create special roads that only function when the mod is installed, unless that becomes an unavoidable and explicitly documented implementation limitation.

## 14. Prioritization

The specification is broad, but the useful minimum is considerably smaller.

Phase 1: Eliminate immediate fiddling
Precise measurements, complete intersection angles, exact numerical input, basic measurement locking and Path construction.
Solves the most frequent construction frustrations without requiring an extensive editing framework.
Phase 2: Solve the Golden Route Problem
Continuous span selection, exact duplication, vertical offsets, modification previews and atomic edits.
Establishes the foundation for safe geometry preservation.
Phase 3: Vertical profiles
Fixed elevation, constant grading, automatic overpasses and underpasses, applied equally to new and existing roads.
Consolidates virtually all elevation-related requests.
Phase 4: Geometric relationships
Horizontal parallels, reference snapping, circular arcs, reusable circular references and tangent fitting.
Enables precise complex junctions and asymmetric layouts.
Phase 5: Refinement
Existing-road horizontal refits, advanced constraints, eased profiles, intermediate Path constraints and more sophisticated circle fitting.
Add only where practical gameplay demonstrates sufficient value.

### Features explicitly deferred

| Feature                                        | Reason                                          |
| ---------------------------------------------- | ----------------------------------------------- |
| Automatic interchange generation               | Automates the engineering decision itself       |
| Full-network traffic optimization              | Outside the road editor's scope                 |
| Persistent geometric dependencies              | Introduces unnecessary CAD-like complexity      |
| Dedicated integrated-circle automation         | General arc construction may suffice            |
| Advanced vertical curvature design             | Constant grading may solve most real cases      |
| General obstacle-aware routing                 | Considerably expands Path's scope               |
| Arbitrary multi-branch network transformations | Difficult topology preservation                 |
| Manual control-section editing suite           | Selection and automatic subdivision may suffice |
| Alternative road physics                       | Violates the additive QoL philosophy            |
| Anarchy and validation overrides               | Undermines the game's engineering constraints   |

## 15. Acceptance scenarios

These are practical gameplay scenarios that can serve as end-to-end acceptance tests. If the mod solves these elegantly, it is fulfilling its intended purpose.

{@body const tests=[["Cruising threshold","Construct a highway curve satisfying a 199.8 m minimum-radius requirement without tiny mouse adjustments."],["Optimized connection","Produce a Path-generated ramp entirely in-game without consulting external CLI instructions."],["Intersection geometry","Read both destination intersection angles in one construction preview."],["Asymmetric junction","Match the heading and selected dimensions of another road without copying its entire shape."],["Horizontal parallel","Duplicate a curved highway at a specified edge separation."],["Vertical parallel","Duplicate an optimized ramp 8 m above its original alignment without changing its horizontal curvature."],["Irregular approach","Redistribute the height of a multi-section approach into a constant grade."],["Automatic bridge","Draw a road over another road and obtain an economically efficient valid bridge profile."],["Automatic tunnel","Repeat the same operation below the existing road."],["Excessive bridge","Shorten an existing bridge without altering its horizontal alignment or endpoint connections."],["Tunnel conversion","Replace an existing tunnel with a feasible bridge while preserving its horizontal geometry."],["Golden route safety","Attempt an invalid elevation modification, cancel it and retain the original road exactly."],["Triangular junction","Construct multiple circular arcs sharing the same radius and centre between the existing roads."],["Existing ramp refinement","Apply Path to an existing ramp without manually recreating its endpoints."],["Native compatibility","Construct ordinary roads with the mod installed and all optional behaviors disabled, obtaining native behavior."]]}
{@body const [done,setDone]=DIL.useState(tests.map(()=>false))}
Gameplay acceptance checklist
{done.filter(Boolean).length}/{tests.length}
{#each tests as t,i}
setDone(old=>old.map((x,j)=>j===i?v:x))}>
{t[0]}
{t[1]}
{/each}
GenUI.copy(tests.map((t,i)=>`${done[i]?"[x]":"[ ]"} ${t[0]}: ${t[1]}`).join("\n"))}>
Copy acceptance checklist

## 16. Final scope

I would consider the mod complete in its core purpose when it provides the following five general abilities:

| Ability   | Question answered                                                          |
| --------- | -------------------------------------------------------------------------- |
| Constrain | Can I specify exactly what I want?                                         |
| Optimize  | Can the editor solve geometry that would be tedious to construct manually? |
| Reproduce | Can I reuse geometry that I have already perfected?                        |
| Modify    | Can I change a road without sacrificing its other properties?              |
| Inspect   | Can I understand exactly what the road I built does?                       |

The five corresponding user-facing feature groups are Precision, Path, Transform, Height and Circle, supported by universal span selection and non-destructive editing.

The most important decisions in this specification are not the individual tools. They are the separation of horizontal geometry from vertical geometry, the symmetry between construction and modification, and the preservation of existing geometry during unrelated edits.

These three decisions prevent the mod from becoming a sprawling collection of narrowly specialized tools.
