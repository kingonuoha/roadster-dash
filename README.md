# Tesla-Dash: Cyber Edition ⚡

A 3D endless runner built with **Three.js**, **Web Audio API**, **TypeScript**, and **Vite**, featuring **Tesla Roadster**, **Cybertruck**, and **Robotaxi (Cybercab)** with procedural 3D models, full garage customization, and offline PWA support.

---

## ⚡ Quick Start

```bash
# Install dev tooling
npm install

# Start Vite development server with HMR on http://localhost:3001
npm run dev

# Typecheck and build optimized production bundle into dist/
npm run build

# Serve production build from dist/ on http://localhost:3001
npm start
```

---

## 🏗️ Project Structure

```text
roadster-dash-main/
├── index.html                        # Clean semantic HTML shell & HUD/modals
├── public/                           # Static PWA icons, vehicle previews, manifest & sw.js
├── src/
│   ├── main.ts                       # Application bootstrapper
│   ├── config/
│   │   └── runtimeConfig.ts          # Runtime mode (local vs. cloud) & storage keys
│   ├── types/
│   │   └── game.ts                   # Shared TypeScript interfaces & global contracts
│   ├── state/
│   │   ├── eventBus.ts               # Typed pub/sub event bus
│   │   └── gameStore.ts              # Reactive store & deterministic EngineBridge
│   ├── vehicles/
│   │   ├── specs.ts                  # Vehicle metadata, hitboxes & blueprint specs
│   │   ├── models/                   # Standalone procedural Three.js vehicle models
│   │   │   ├── cybertruckModel.js
│   │   │   └── robotaxiModel.js
│   │   └── adapters/                 # Typed vehicle rig builders (thrusters, wheels, plates, neon)
│   │       ├── vehicleKit.ts
│   │       ├── cybertruckAdapter.ts
│   │       └── robotaxiAdapter.ts
│   ├── services/
│   │   ├── localGameEngine.ts        # Local progression, wallet, quests, garage & leaderboards
│   │   └── localAuthEngine.ts        # Offline local pilot authentication adapter
│   ├── engine/
│   │   ├── appPath.ts                # Asset and route path helpers
│   │   ├── coreRuntime.js            # 60 Hz simulation, Three.js world, shaders & Web Audio
│   │   └── vendor/authClient.js      # Optional cloud/Supabase client chunk
│   ├── ui/
│   │   ├── loadingScreen.ts          # Smooth loading progress controller
│   │   ├── vehicleDock.ts            # Menu & Garage vehicle selector binding
│   │   ├── specModal.ts              # 3D Blueprint & Fleet Specs modal controller
│   │   └── cockpitControls.ts        # Cockpit quick-actions & keyboard guards
│   ├── pwa/
│   │   └── registerSw.ts             # Production offline Service Worker registration
│   └── styles/
│       ├── base.css                  # Core HUD, screen, and modal styles
│       ├── vehicles.css              # Vehicle dock, garage picker & blueprint modal styles
│       └── cockpit.css               # Cyber cockpit layout & responsive framing
├── server.js                         # Zero-dependency production static server for dist/
├── vite.config.ts                    # Vite bundling & chunk-splitting configuration
└── tsconfig.json                     # Strict TypeScript configuration
```

---

## 🏎️ Playable Vehicles

1. **Tesla Roadster** — Aerodynamic carbon hypercar with active rear wing, SpaceX cold-gas rear thrusters, and underside hover jets.
2. **Tesla Cybertruck (Cyberbeast)** — Faceted 30X stainless-steel exoskeleton, continuous front/rear LED lightbars, motorized tonneau vault, and 4-view blueprint modal.
3. **Tesla Robotaxi (Cybercab)** — Autonomous butterfly-door coupe with staggered 18"/21" flush aero disc wheels and full custom paint/wheel/tint/neon/plate support.

---

## 🎮 Game Controls

| Action | PC Controls | Mobile / Touch |
| :--- | :--- | :--- |
| **Steer / Change Lane** | `←` `→` or `A` `D` | Swipe Left / Right |
| **Jump / Hold Hover** | `↑` or `Space` | Tap / Hold / Swipe Up |
| **Ground Slam / Fast Fall** | `↓` or `S` | Swipe Down |
| **Rocket Thruster Boost** | Hold `Shift` | Hold `BOOST` button |
| **Use Power-up Item** | `Z` | Tap `ITEM` button |
| **Pause / Mute** | `P` / `M` | Pause / Mute buttons |
