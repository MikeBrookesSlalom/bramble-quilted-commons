/* ------------------------------------------------------------------
   The character roster. Every skin shares one animation rig, but
   "species" picks a genuinely different body — a bear, a bunny in a
   crochet dress, a fox with a tail, a flippered seal — not just a
   recolour of the same shape.
------------------------------------------------------------------ */

export const CHARACTERS = [
  {
    id: 'bramble',
    emoji: '🐻',
    name: 'Bramble',
    price: 0,
    blurb: 'The original bear. White head, blue marled yarn, a pink thread bow.',
    species: 'bear',
    headHex: '#ffffff', headAccent: '#e8f1f7',
    bodyHex: '#4faee6', bodyAccent: '#46a5df', limbHex: '#4aa9e2',
    collarHex: '#f7a9bd',
    swatch: ['#ffffff', '#4faee6'],
  },
  {
    id: 'evalina',
    emoji: '🐰',
    name: 'Evalina',
    price: 150,
    blurb: 'A pink bunny with a bow in her ears and a little crochet dress.',
    species: 'bunny',
    headHex: '#fffdfb', headAccent: '#fce6f0',
    bodyHex: '#f28fb8', bodyAccent: '#ee7aa8', limbHex: '#f28fb8',
    collarHex: '#e0559a', dressHex: '#f6a8cc', bowHex: '#e0559a',
    swatch: ['#fffdfb', '#f28fb8'],
  },
  {
    id: 'clementine',
    emoji: '🦊',
    name: 'Clementine',
    price: 220,
    blurb: 'A peachy fox with pointed ears, a bushy tail and a cream belly.',
    species: 'fox',
    headHex: '#fff3e8', headAccent: '#ffe1c9',
    bodyHex: '#f2a15e', bodyAccent: '#ee9750', limbHex: '#f0a563',
    collarHex: '#a8d9b0',
    swatch: ['#fff3e8', '#f2a15e'],
  },
  {
    id: 'marina',
    emoji: '🦭',
    name: 'Marina',
    price: 260,
    blurb: 'A minty little seal with tiny ears and flippers instead of paws.',
    species: 'seal',
    headHex: '#f4fffa', headAccent: '#dff5ec',
    bodyHex: '#7fcfb0', bodyAccent: '#6cc2a2', limbHex: '#74c8a8',
    collarHex: '#f4a68f',
    swatch: ['#f4fffa', '#7fcfb0'],
  },
  // ---- legendary tier: pricey, flashy, and gloriously over the top ----
  {
    id: 'ember',
    name: 'Ember',
    tier: 'legendary',
    emoji: '🐲',
    price: 600,
    blurb: 'A dragon! Flapping wings, golden spikes and a blaze of embers wherever she goes.',
    species: 'dragon',
    headHex: '#ffe6cc', headAccent: '#ffcfa0',
    bodyHex: '#e8452b', bodyAccent: '#d63a22', limbHex: '#e5502f',
    collarHex: '#ffc83d', wingHex: '#c92f1d', spikeHex: '#ffc83d',
    glow: 0xff7a1a,
    trail: { colors: [0xff7a1a, 0xffb000, 0xff3d00, 0xffe08a], rate: 42, idleRate: 8, lift: 1.5, grav: 1.2, size: 0.26 },
    swatch: ['#ffb000', '#e8452b'],
  },
  {
    id: 'stardust',
    name: 'Stardust',
    tier: 'legendary',
    emoji: '🦄',
    price: 800,
    blurb: 'A rainbow unicorn with a glowing horn, a streaming mane and a trail of stars.',
    species: 'unicorn',
    headHex: '#fffaff', headAccent: '#f3e6ff',
    bodyHex: '#c9a6f2', bodyAccent: '#bb96ea', limbHex: '#c3a0ef',
    collarHex: '#ffd36b', hornHex: '#ffd84d',
    maneColors: ['#ff6b9d', '#ffb86b', '#ffe66b', '#7be0a0', '#6bc9ff', '#b28cff'],
    glow: 0xd9b8ff,
    trail: { colors: [0xff6b9d, 0xffd36b, 0x8be28b, 0x6bd6ff, 0xb28cff, 0xffffff], rate: 48, idleRate: 10, lift: -0.2, grav: -1.4, flutter: 1.2, size: 0.24 },
    swatch: ['#ffd1f0', '#9a7be8'],
  },
  {
    id: 'solara',
    name: 'Solara',
    tier: 'legendary',
    emoji: '🔥',
    price: 1000,
    blurb: 'A blazing phoenix: flame wings, a fan of golden tail feathers and a crown of fire.',
    species: 'phoenix',
    headHex: '#fff3c4', headAccent: '#ffe08a',
    bodyHex: '#ffb21e', bodyAccent: '#ff8a1e', limbHex: '#ffa01e',
    collarHex: '#ff4d2b', wingHex: '#ff6a1e', beakHex: '#ff7a1a',
    glow: 0xffc040,
    trail: { colors: [0xffd34d, 0xff8a2b, 0xff4d2b, 0xfff0a0], rate: 54, idleRate: 12, lift: 1.9, grav: 2.0, size: 0.3 },
    swatch: ['#fff0a0', '#ff6a1e'],
  },
  // ---- secret tier: not for sale — only a champion can earn this one ----
  {
    id: 'astra',
    name: 'Astra',
    tier: 'secret',
    emoji: '🚀',
    price: 0,
    blurb: 'A cosmic space-cat in a glass helmet! A galaxy-knit coat, a blazing jetpack, three orbiting moons — and a hover that lasts twice as long.',
    species: 'cosmic',
    galaxy: true,
    headHex: '#f4efff', headAccent: '#cdbff5',
    bodyHex: '#7a4bf0', bodyAccent: '#ff62c8', limbHex: '#4a8bff',
    collarHex: '#ffd84d', glow: 0x9ad8ff,
    hoverMult: 2,
    trail: { colors: [0x7df9ff, 0xff7ad9, 0xffffff, 0xffe066, 0xb28cff], rate: 58, idleRate: 14, lift: 0.2, grav: -0.4, flutter: 2, size: 0.26, jet: true },
    swatch: ['#ffd9f5', '#5b3fd0'],
    unlockHint: 'Defeat the Toybox boss to unlock!',
  },
];

export const DEFAULT_CHARACTER = 'bramble';

export function findCharacter(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}
