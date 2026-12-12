# Bramble and the Quilted Commons

A whimsical 3D obby (obstacle course) starring **Bramble** — a 3D model of the
chunky blue-and-white knitted bear, built from the photos of the real toy: the
wide flat white head with its plain, faceless front, big marled ears tacked on at
the corners with pink thread, long dangling arms and legs in blue-and-white
marled yarn, and the pink thread tied in a bow at the neck.

Everything in the world is made of cloth: a patchwork-quilt meadow, a pond of
blue felt, giant buttons for stepping stones, sliding ribbon platforms, a tomato
pincushion with springs, a tower of thread spools, bobbing balls of yarn, a
sewing needle for a bridge, and a giant felt flower at the summit.

There are no enemies and nothing to lose — just a world to climb and explore.
Find the Golden Thimble and you can choose to continue into a second level,
**The Midnight Mending Loft** — a genuinely different night-time route: a
quick zigzag of lantern buttons, platforms that sway toward and away from
you instead of side to side, a chain of small bouncy pops, a gondola you
ride across a gap, a switchback spiral up a tower of spools, one huge
spring launch, and a calm silver-needle bridge to a Silver Thimble at the
top. Finishing it (worth more spools than level one) opens a third level,
**The Great Autumn Oak** — a harvest meadow of pumpkins, wheat and a
scarecrow, with leaves blowing everywhere. Unlike the first two it isn't a
line at all: the whole level winds *around* one enormous knitted oak. You
hop a curving pumpkin patch, spiral up the trunk on fungus shelves, swinging
acorns and big drifting leaves, bounce off leaf piles, and fight real
gusts of wind (which nudge you mid-air, more the higher you climb) on the
way to a leaf-pile launch into the canopy and the Golden Acorn at the crown.
Finishing it opens a fourth level, **The Grand Toybox** — a giant playroom
floor (crayons, dominoes, toy soldiers) with its own kind of course: hop
alphabet-block stairs, ride a toy train across a gap, bounce along a
xylophone, get fired from a jack-in-the-box, fight your way along conveyor
belts that carry you, and pick up the **toy bazooka** from the prize counter
(pop balloons to practise). Yo-yo lifts take you to the lid of a giant toy
chest, where **Baron Von Wind-Up**, a tin robot with a brass key in his back,
wakes up. He throws bouncy balls and stomps shockwaves you have to jump, and
gets faster at two-thirds and one-third health. You have three hearts; get
knocked out and you restart at the arena door, but he doesn't heal past the
phase you reached. Twelve foam rockets and his key stops turning — and a
secret friend joins you (see below). Finishing level 4 pays the most spools
of all and opens a fifth level.

**Level 5 — The Zipper Speedway** is the speed run. The physics change: you
build momentum the longer you run flat out (the flow bar under the clock raises
your top speed), you carve turns without losing speed, and you coast a long way
when you let go. Dash pads (arrows) and dash rings fling you forward, springs
launch you to the high road, and the camera swings round and widens its view as
you go faster. It is long (about a minute at full tilt), with three loop-the-loops, a
mega loop, and a speed tube that runs you up the wall and along the ceiling upside
down. The clock starts when you first move; finish under 65s for gold,
85s for silver, 115s for bronze (bonus spools for each). Your best time is
saved. After the chequered flag you can start the whole game over — your spool
balance and unlocked characters are never reset.

Finish a run and you earn spools of thread — spend them in the Yarn Shop
(the 👗 button) to unlock new knitted friends, each a genuinely different
animal, not just a recolour: **Evalina**, a pink bunny with a bow in her
ears and a little crochet dress; **Clementine**, a peachy fox with a bushy
tail; and **Marina**, a minty seal with flippers instead of paws.

There's also a **Legendary** tier — dearer and a lot more bombastic, each with
a glowing aura, big extras and a trail of particles as they move:
**Ember** (a dragon with flapping bat wings, golden horns and spikes, and a
trail of embers), **Stardust** (a unicorn with a glowing spiral horn, rainbow
mane and tail, and a trail of rainbow stars) and **Solara** (a phoenix with
feathered flame wings, a tail fan, a crown of fire and a blaze of sparks).
Whoever you're wearing remembers itself between sessions.

And one **secret** friend that can't be bought: beat the Toybox boss to meet **Astra**, a space-cat in a glass helmet with a galaxy-knit coat, a blazing jetpack, three orbiting moons, and a hover that lasts twice as long. Until then she shows as a locked "???" card in the shop.

Standing still for a couple of seconds sets off a little gesture — a
curious look around, a big stretch, a happy wiggle — and any input
snaps straight back to normal. Double-jump (flutter) now hangs in the
air for a moment before gravity takes back over, useful for lining up
a tricky landing. A bouncy little generative soundtrack — a plucked bassline, a
whimsical repeating melody riff and a soft shaker — plays in the
background (🎵 button to mute). Nothing is a sound file, it's all
synthesized live.

## Playing

Double-click **`Play Bramble.command`**, and the game opens in your browser.

(It starts a small local web server first. Browsers won't run a game like this
straight off the disk, so opening `index.html` by itself will show a blank page.)

To stop playing, close the Terminal window that opened alongside it.

### Controls

| | |
|---|---|
| `W` `A` `S` `D` or arrow keys | wander |
| `Space` | hop — press again in mid-air for a flutter jump |
| mouse drag (or move, once the pointer is locked) | look around |
| scroll wheel | zoom the camera in and out |
| `R` | return to the last thimble checkpoint |
| `F` or `Enter` (🚀 button on touch) | fire the toy bazooka, once you've picked it up in level 4 |

Fall off? You reappear at the last silver thimble you touched. There's no
penalty and no timer.

## The route

1. **The Meadow** — a patchwork island under an embroidery-hoop arch.
2. **Button pond** — five giant buttons bobbing over blue felt water.
3. **Linen Ledge** — a bunting-strung ledge (checkpoint).
4. **Ribbon sliders** — four woven platforms sliding side to side.
5. **The Pincushion** — walk onto a knitted spring and get flung skyward.
6. **Spool tower** — four spools of thread spiralling upward.
7. **The reel lift** — a bobbin that rises and falls on a thread.
8. **Yarn balls** — three bobbing woollen stepping stones.
9. **The needle bridge** — a walk along a giant sewing needle.
10. **The summit flower** — and the Golden Thimble on top.

Twelve gold buttons are scattered along the way. They're optional — the win
screen counts how many you found, and the world stays open afterwards.

## How it is built

Plain JavaScript and [three.js](https://threejs.org) (bundled in `lib/`, so it
works with no internet connection). No build step, no dependencies to install.

| file | what it does |
|---|---|
| `src/textures.js` | paints every fabric — knit stitches, felt, weave, patchwork, wound thread — onto 2D canvases at load time |
| `src/bear.js` | builds the knitted character out of lumpy spheres, parameterized by a "skin" (colours + ear shape), and animates it — walking, jumping, hovering, idle gestures |
| `src/characters.js` | the roster, in two tiers — everyday friends and legendary ones — each a species plus yarn colours and (for legendaries) a glow and particle trail |
| `src/progress.js` | localStorage-backed currency, unlocks and the selected character |
| `src/level.js` | all four worlds: platforms, props, collectibles and checkpoints |
| `src/leaves.js` | the field of tumbling autumn leaves that follows you through level 3 |
| `src/game.js` | movement, collision, camera, the game loop, and switching between levels |
| `src/weapon.js` | the toy bazooka: foam rockets with camera-heading aim and generous aim-assist |
| `src/boss.js` | Baron Von Wind-Up — the tin robot, his attacks, phases and break-apart defeat |
| `src/particles.js` | puffs of lint, sparkles and confetti scraps |
| `src/sound.js` | a small soft synth for hops, boings, the fanfare, and a generative ambient soundtrack |

Platforms are deliberately **one-way**: you sail up through them and land on
top, so a mistimed jump never bonks you on the head — it keeps the climb
forgiving for small hands.

Want to fiddle? Open the browser console and use `game` — for example
`game.pos.set(0, 34.4, -110)` teleports Bramble to the summit.
