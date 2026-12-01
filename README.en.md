<p align="center"><img src="assets/house-banner.svg" width="920" alt="SOTKAI | DOM 13×9"></p>

# DOM 13×9 — Residential Engineering Explorer

[Русская документация](README.md)

DOM 13×9 is a self-contained browser application for exploring a single-storey residential house, its construction systems, utilities and preliminary cost estimate. It is aimed at Russian-speaking users in Russia and the CIS, using metric units, Russian-language drawings and ruble-based estimates. Its baseline scenario is Baltiysk, Kaliningrad Region, Russia; local adaptation is essential elsewhere.

## What it includes

- Interactive 3D model, dimensioned floor plans, walkthrough and construction stages.
- Foundation, masonry, gable roof (22°), timber details and finishes.
- Water, sewerage, underfloor heating, ventilation with heat recovery, electrical panels and boiler-room piping.
- Material quantities, editable cost estimates, planned and actual expenses, work scheduling and deliveries.
- Printable A3 sheets, CSV estimate export and project file import/export.

The model represents a 13 × 9 m foundation footprint (117 m²), a kitchen/living room with a vaulted ceiling, three rooms, two bathrooms and utility spaces. It includes a strip foundation made of precast concrete blocks and 300 mm D500 exterior masonry.

## Run locally

Download and extract the repository, then open `index.html` in a browser. The primary application is bundled with Three.js r128 and does not require a backend. A non-WebGL view is available. To rebuild, run `python3 v18/build.py`; the original output is `v18/dom-13x9.html`.

## Important limitations

This is a preliminary educational and planning model, **not certified construction documentation**. Russian baseline assumptions do not imply compliance throughout the CIS. Local site surveys, load verification, code review, structural and MEP design by qualified professionals are required before construction. Known unresolved model clashes remain in edition 90. Prices and schedules are indicative. No independent engineering certification or full new test run is claimed.

The project owner's software license has not been selected. See [third-party notices](licenses/README.md) for bundled components.

**SOTKAI — Weave the Future**
