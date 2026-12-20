<p align="center"><img src="assets/house-banner.svg" alt="The 13 × 9 m house seen from the entrance" width="920"></p>

# House 13×9

[Русский](README.md) · **English**

I built this model of a single-storey house in the Kaliningrad region to work through the floor plan, utilities and cost estimate together. Follow a heating loop on the plan or lift the roof in 3D to see how the rafters span the vaulted kitchen and living room.

**[Open the 3D model](https://sotkai.github.io/house-13x9-cis/)** · [Download for offline use](https://github.com/sotkai/house-13x9-cis/archive/refs/heads/main.zip)

## Getting started

The controls are in Russian. Choose **Стройка за минуту** to watch the build from the foundation up, or **Прогулка по дому** to walk through the rooms. Reopen the guide under **Разделы → С чего начать**.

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

## Offline use

Extract the ZIP and open `index.html` in your browser. The model, fonts and drawings are bundled in that file and work offline. If WebGL is unavailable, the drawings and cost estimate remain accessible.

## Find your way around

| In the app | What you can do |
|---|---|
| **Разделы → Кровля и разрезы** | See the roof framing and sections through the 22° gable roof. |
| **Разделы → Тёплый пол** | Follow the underfloor heating pipes. The same menu has sheets for ventilation, plumbing and electrical systems. |
| **Смета** | Change material prices, record purchases and export the estimate as a CSV. Amounts are in rubles. |
| **План работ** | Follow the construction schedule, material purchases and deliveries. |
| **Разделы → Комплект на печать** | Print a set of A3 drawings. |

To move your settings and expenses to another device, choose **Разделы → Сохранить проект в файл**. The estimate can also be exported as CSV.

## House specifications

The footprint includes a kitchen and living room, three other rooms, two bathrooms, a utility room, an entrance hall, a corridor and a dressing room. I chose a 22° gable roof, hydronic underfloor heating, an electric boiler, heat recovery ventilation and a 15 kW three-phase supply.

The 13 × 9 m dimensions are measured at the outer edges of the foundation. The resulting 117 m² is the foundation footprint. The model uses 300 mm D500 masonry blocks for the exterior walls and precast concrete blocks for the strip foundation.

## Before building

I use the model for planning and preliminary estimates. Construction requires working drawings and site-specific checks of the ground, foundation, loads and building services. Some details are still unresolved, including two lintels that overlap where load-bearing walls meet. The estimate and schedule are approximate.

## Source and licences

I maintain the geometry and calculations in `v18/engine.js` and the interface in `v18/page.tpl.html`. From the repository root I run

```sh
python3 v18/build.py
node --check v18/engine.js
node v18/prop_engine.js
```

The build writes `v18/dom-13x9.html` and `v18/test/index.html`. I update the root `index.html` separately. The browser tests use Playwright and Chromium. Some expect `python3 -m http.server 8772 --directory v18/test`.

I allow personal, non-commercial use, private changes and printing. Redistribution and commercial use require my written permission. [Model terms](LICENSE) · [Three.js and fonts](licenses/README.md)
