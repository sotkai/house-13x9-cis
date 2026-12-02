<p align="center"><img src="assets/house-banner.svg" alt="The 13 × 9 m house seen from the entrance" width="920"></p>

# House 13×9

A single-storey house model for Russia’s Kaliningrad region. The living room and kitchen share a vaulted ceiling, while the other rooms sit below an unheated attic. The roof sections show how the two parts fit together.

[Open the 3D model](https://sotkai.github.io/house-13x9-cis/) · [Download the model (.zip)](https://github.com/sotkai/house-13x9-cis/archive/refs/heads/main.zip) · [Русская версия](README.md)

## Inside the model

**Electrical panel in 3D**

[![Full distribution board and close-up of the top two DIN rails](assets/screenshots/electrical-panel.webp)](assets/screenshots/electrical-panel.webp)

The full cabinet is on the left. The close-up shows the incoming supply equipment and the row of combined residual-current and overcurrent breakers below it. The device labels and wire routes are visible at full size.

**Underfloor heating**

[![Pipe loops, manifold and loop lengths on the floor plan](assets/screenshots/underfloor-heating.webp)](assets/screenshots/underfloor-heating.webp)

All ten loops are shown from above. Follow the pipes from the boiler room through the entrance hall. The list on the right gives the length of each loop, including the runs to and from the manifold.

**Rafter cut detail**

[![Selected roof rafter in the 3D frame and its dimensioned cut sheet](assets/screenshots/rafter-cuts.webp)](assets/screenshots/rafter-cuts.webp)

The yellow rafter sits on the south slope at the west gable. Its cut sheet shows a 5,640 mm blank, a 68° end cut measured from the edge, and a 160 mm seat cut where it rests on the wall plate.

## Open the model

On the start screen, choose **Стройка за минуту** to watch the entire build or **Прогулка по дому** to walk in from the porch. Use the browser’s Back and Forward buttons to move between drawings you have opened. To return to the guide, choose **Разделы → С чего начать**.

Extract the ZIP and open `index.html` in your browser. The model, fonts and drawings are bundled in that file and work offline. The interface is in Russian. If WebGL is unavailable, the drawings and cost estimate remain accessible.

## Find your way around

| In the app | What you can do |
|---|---|
| **Разделы → Кровля и разрезы** | See the roof framing and sections through the 22° gable roof. |
| **Разделы → Тёплый пол** | Follow the underfloor heating pipes. The same menu has sheets for ventilation, plumbing and electrical systems. |
| **Смета** | Change material prices, record purchases and export the estimate as a CSV. Amounts are in rubles. |
| **План работ** | Follow the construction schedule, material purchases and deliveries. |
| **Разделы → Комплект на печать** | Print a set of A3 drawings. |

The 13 × 9 m dimensions are measured at the outer edges of the foundation. The resulting 117 m² is the foundation footprint. The model uses 300 mm D500 masonry blocks for the exterior walls and precast concrete blocks for the strip foundation.

## Before building

This version of the model is intended for planning. Construction requires working drawings and site-specific checks of the ground, foundation, loads and building services. Some details are still unresolved, including two lintels that overlap where load-bearing walls meet. The estimate and schedule are approximate.

## Source and licences

Run `python3 v18/build.py` to build `v18/dom-13x9.html` and the test page. The downloadable `index.html` is updated separately. The project code has no licence specified yet. Licence texts for Three.js, Golos Text and Jura are in the [third-party notices](licenses/README.md).
