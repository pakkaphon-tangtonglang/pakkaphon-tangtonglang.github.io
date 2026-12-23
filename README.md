# Portfolio site

Source of https://pakkaphon-tangtonglang.github.io, in Thai and English.

- [Purchase-to-pay analytics](https://github.com/pakkaphon-tangtonglang/p2p-payment-analytics): which order items get paid each week
- [Thai finance assistant](https://github.com/pakkaphon-tangtonglang/agenticaiforpersonalfinance): LLM agents on the web and LINE
- [Bangkok condo prices](https://github.com/pakkaphon-tangtonglang/bangkok-undervalue-condo): how prices fall with distance from the train

The 3D scene uses the projects' own data. One set of blocks forms Bangkok (block height is the median asking price in each 600 m cell), then 13 weeks of paid order items, then 430 router test calls. Without a graphics chip the page shows the same content without the scene.

Plain HTML, CSS and JavaScript with no build step. Run `python -m http.server` here and open http://localhost:8000.

Built with [Basecoat](https://basecoatui.com) 1.5.1 for the components and [Chart.js](https://www.chartjs.org) 4.6.3 for the chart, [Three.js](https://threejs.org) 0.188 for the scene (all MIT), and the IBM Plex Sans Thai Looped font (SIL OFL). Colours are based on the [Nord](https://www.nordtheme.com) palette (MIT). Copies and licences are in `lib/` and `fonts/`. Station and river data © OpenStreetMap contributors.

Visits are counted with [GoatCounter](https://www.goatcounter.com), without cookies.
