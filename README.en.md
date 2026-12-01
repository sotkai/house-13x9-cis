<p align="center"><img src="assets/house-banner.svg" alt="The 13 × 9 m house seen from the entrance" width="920"></p>

# House 13×9

A single-storey house model for Baltiysk in Russia’s Kaliningrad region. The living room and kitchen share a vaulted ceiling, while the other rooms sit below an unheated attic. The roof sections show how the two parts fit together.

[Download the model (.zip)](https://github.com/sotkai/house-13x9-cis/archive/refs/heads/main.zip) · [Русская версия](README.md)

## Open the model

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

Edition 90 is a planning model. Construction requires working drawings and site-specific checks of the ground, foundation, loads and building services. Some details are still unresolved, including two lintels that overlap where load-bearing walls meet. The estimate and schedule are approximate.

## Source and licences

Run `python3 v18/build.py` to build `v18/dom-13x9.html` and the test page. The downloadable `index.html` is updated separately. The project code has no licence specified yet. Licence texts for Three.js, Golos Text and Jura are in the [third-party notices](licenses/README.md).
