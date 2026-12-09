import type { VehicleId, VehicleSpec } from '../types/game';

export const VEHICLE_SPECS: Record<VehicleId, VehicleSpec> = {
  roadster: {
    id: 'roadster',
    label: 'ROADSTER',
    defaultPlate: 'RDSTR',
    title: 'TESLA ROADSTER // SPACEX HYPERCAR',
    img: '/images/veh-roadster.png',
    alt: 'Tesla Roadster 3D Render',
    caption: 'NEXT-GEN ROADSTER // EXCLUSIVE HOVER-FLIGHT & STUNT PACKAGE',
    hitbox: { hw: 0.85, hl: 2.25, height: 1.24 },
    specs: [
      ['CLASS ROLE', 'SpaceX Hypercar (+7% Top Speed, +14% Lane Snap)'],
      ['SIGNATURE ABILITY', 'Cold-Gas Overdrive (6.2m Hover Flight & Mid-Air Stunts)'],
      ['DRIVETRAIN', 'Tri-Motor Plaid AWD + Active Rear Wing'],
      ['ACCELERATION', '0-60 mph in < 1.1s (SpaceX Thrusters)'],
      ['AERODYNAMICS', 'Active Extending Downforce Wing + Barrel Rolls/Flips'],
      ['PROPULSION', '4 Rear Cold-Gas Thrusters + 4 Underside Hover Jets']
    ]
  },
  cybertruck: {
    id: 'cybertruck',
    label: 'CYBERTRUCK',
    defaultPlate: 'CYBRTRK',
    title: 'TESLA CYBERTRUCK // 3D BLUEPRINT',
    img: '/images/cybertruck_ref.jpg',
    alt: 'Tesla Cybertruck 4-View Reference Sheet',
    caption: 'CYBERBEAST BRAWLER // EXOSKELETON ARMOR + CYBER SLAM',
    hitbox: { hw: 0.9, hl: 2.38, height: 1.5 },
    specs: [
      ['CLASS ROLE', 'Armored Brawler (Pneumatic Hop & Kinetic Slam Wave)'],
      ['SIGNATURE ABILITY', 'Exoskeleton Armor (Absorbs 1 Crash / 24s Cooldown)'],
      ['EXOSKELETON', 'Ultra-Hard 30X Cold-Rolled Stainless Steel'],
      ['SUSPENSION', '16" Active Air Suspension (Clears Cars, No Rocket Hover)'],
      ['DRIVETRAIN', 'Cyberbeast Tri-Motor AWD (845 HP)'],
      ['AERO / VAULT', 'Active Retractable Tonneau + Rear Diffuser Boost']
    ]
  },
  robotaxi: {
    id: 'robotaxi',
    label: 'ROBOTAXI',
    defaultPlate: 'ROBOTXI',
    title: 'TESLA ROBOTAXI // CYBERCAB EDITION',
    img: '/images/veh-robotaxi.png',
    alt: 'Tesla Robotaxi 3D Render',
    caption: 'AUTONOMOUS CYBERCAB // FSD AUTO-EVADE + MAGNETIC HARVEST',
    hitbox: { hw: 0.87, hl: 2.19, height: 1.41 },
    specs: [
      ['CLASS ROLE', 'Autonomous Tech (+45% Air Regen & 6.5m Pickup Magnet)'],
      ['SIGNATURE ABILITY', 'FSD Auto-Evade (Dodges 1 Fatal Crash / 20s Cooldown)'],
      ['CHASSIS', 'Adaptive Low-Hop Suspension (Level Cabin, No Flips)'],
      ['BODYWORK', 'Gold-Anodized Stainless Aero Shell + Butterfly Doors'],
      ['AERODYNAMICS', 'Flush Full-Disc Aero Wheel Covers + Teardrop Tail'],
      ['PROPULSION', 'Induction Wireless Charge + Rear Aero Boost']
    ]
  }
};

export const VEHICLE_ORDER: readonly VehicleId[] = ['roadster', 'cybertruck', 'robotaxi'];
