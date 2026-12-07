// Autopilot stress test for Golden Boot Cup (Node, no DOM): plays many seeded
// matches with the same autopilot the screenshot scenes use, and reports whether
// the game is completable, winnable and free of crashes or dead-ends.
// Run: node test/autopilot.mjs
import { createRandom } from '../game/src/random.js';
import { createWorld, EVENT_GOAL, EVENT_OVER } from '../game/src/world.js';
import { autopilot, stageShot } from '../game/src/shots.js';
import { STEP } from '../game/src/config.js';

const GAMES = 100;
const MAX_STEPS = Math.floor(220 / STEP);

let crashes = 0;
let finished = 0;
let azureWins = 0;
let crimsonWins = 0;
let draws = 0;
let totalGoals = 0;
let minGoals = Infinity;
let maxGoals = 0;
let firstToThree = 0;

for (let seed = 1; seed <= GAMES; seed += 1) {
  try {
    const world = createWorld(createRandom(seed));
    world.reset('azure');
    world.kickoff('azure');
    let steps = 0;
    let events = 0;
    while (steps < MAX_STEPS && world.state.phase !== 'over') {
      events = world.step(STEP, autopilot(world.state), false);
      steps += 1;
      if (events & EVENT_OVER) break;
    }
    const s = world.state;
    if (s.phase !== 'over') {
      console.log(`seed ${seed}: NOT OVER after ${steps} steps (phase ${s.phase}, timeLeft ${s.timeLeft.toFixed(1)})`);
      continue;
    }
    finished += 1;
    const goals = s.score.azure + s.score.crimson;
    totalGoals += goals;
    minGoals = Math.min(minGoals, goals);
    maxGoals = Math.max(maxGoals, goals);
    if (s.score.azure > s.score.crimson) azureWins += 1;
    else if (s.score.crimson > s.score.azure) crimsonWins += 1;
    else draws += 1;
    if (s.score.azure >= 3 || s.score.crimson >= 3) firstToThree += 1;
  } catch (err) {
    crashes += 1;
    console.log(`seed ${seed}: CRASH`, err.message);
  }
}
console.log(`games ${GAMES}: finished ${finished}, crashes ${crashes}`);
console.log(`azure wins ${azureWins}, crimson wins ${crimsonWins}, draws ${draws}`);
console.log(`goals per match: mean ${(totalGoals / Math.max(1, finished)).toFixed(2)}, min ${minGoals}, max ${maxGoals}`);
console.log(`first-to-3 endings: ${firstToThree}`);

// Determinism: the same seed twice must give the same final score.
function playOut(seed) {
  const world = createWorld(createRandom(seed));
  world.reset('azure');
  world.kickoff('azure');
  let steps = 0;
  while (steps < MAX_STEPS && world.state.phase !== 'over') {
    world.step(STEP, autopilot(world.state), false);
    steps += 1;
  }
  const s = world.state;
  return `${s.score.azure}-${s.score.crimson}|${Math.round(s.ball.x)},${Math.round(s.ball.y)}|${steps}`;
}
const a = playOut(7);
const b = playOut(7);
console.log(`determinism seed 7: ${a} vs ${b} -> ${a === b ? 'IDENTICAL' : 'MISMATCH'}`);

// Screenshot scenes, seed 1.
for (const name of ['start', 'play', 'goal', 'end']) {
  const world = createWorld(createRandom(1));
  const scene = stageShot(name, world);
  const s = world.state;
  console.log(`shot ${name}: screen=${scene.screen} phase=${s.phase} score=${s.score.azure}-${s.score.crimson} timeLeft=${Math.round(s.timeLeft)}`);
}
// Goal scene across seeds: which seeds actually produce a GOAL frame?
const goalSeeds = [];
for (let seed = 1; seed <= 12; seed += 1) {
  const world = createWorld(createRandom(seed));
  const scene = stageShot('goal', world);
  if (scene.screen === 'goal') goalSeeds.push(seed);
}
console.log(`goal scene reaches GOAL for seeds: ${goalSeeds.join(', ') || 'NONE'}`);
