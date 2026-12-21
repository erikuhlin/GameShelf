import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseStoryProgressPercent,
  formatStoryProgressValue,
  getStoryProgressStageLabel,
} from './storyProgress';
import { GamingGoalEngine } from './gamingGoalEngine';
import type { Game } from '../types/game';

function makeGame(overrides: Partial<Game>): Game {
  return {
    id: 'test-game',
    title: 'Test Game',
    platforms: ['PlayStation 5'],
    genres: ['Action'],
    developers: ['Studio'],
    status: 'playing',
    is_owned: true,
    notes: '',
    todos: [],
    play_types: ['singlePlayer'],
    ...overrides,
  };
}

test('storyProgress: parseStoryProgressPercent parses percentages and clamps range', () => {
  assert.equal(parseStoryProgressPercent('45%'), 45);
  assert.equal(parseStoryProgressPercent('100%'), 100);
  assert.equal(parseStoryProgressPercent('0%'), null);
  assert.equal(parseStoryProgressPercent('150%'), 100);
  assert.equal(parseStoryProgressPercent('-5%'), null);
  assert.equal(parseStoryProgressPercent(42), 42);
  assert.equal(parseStoryProgressPercent(0), null);
  assert.equal(parseStoryProgressPercent(null), null);
  assert.equal(parseStoryProgressPercent(''), null);
  assert.equal(parseStoryProgressPercent('  '), null);
});

test('storyProgress: parseStoryProgressPercent handles legacy Swedish and English values', () => {
  assert.equal(parseStoryProgressPercent('justStarted'), 15);
  assert.equal(parseStoryProgressPercent('Precis börjat'), 15);
  assert.equal(parseStoryProgressPercent('midway'), 50);
  assert.equal(parseStoryProgressPercent('Halvvägs'), 50);
  assert.equal(parseStoryProgressPercent('Mitt i det'), 50);
  assert.equal(parseStoryProgressPercent('nearEnd'), 85);
  assert.equal(parseStoryProgressPercent('Snart klar'), 85);
  assert.equal(parseStoryProgressPercent('Närmar mig slutet'), 85);
  assert.equal(parseStoryProgressPercent('completed'), 100);
  assert.equal(parseStoryProgressPercent('Klar'), 100);
  assert.equal(parseStoryProgressPercent('Akt 1'), 25);
  assert.equal(parseStoryProgressPercent('Act 2'), 50);
  assert.equal(parseStoryProgressPercent('Akt 3'), 75);
});

test('storyProgress: formatStoryProgressValue formats unset and clamped values', () => {
  assert.equal(formatStoryProgressValue(0), null);
  assert.equal(formatStoryProgressValue(-10), null);
  assert.equal(formatStoryProgressValue(null), null);
  assert.equal(formatStoryProgressValue(42), '42%');
  assert.equal(formatStoryProgressValue(100), '100%');
  assert.equal(formatStoryProgressValue(120), '100%');
});

test('storyProgress: getStoryProgressStageLabel maps stage boundaries correctly', () => {
  assert.equal(getStoryProgressStageLabel(0), 'Ej angivet');
  assert.equal(getStoryProgressStageLabel(null), 'Ej angivet');
  assert.equal(getStoryProgressStageLabel(1), 'Precis börjat');
  assert.equal(getStoryProgressStageLabel(24), 'Precis börjat');
  assert.equal(getStoryProgressStageLabel(25), 'Mitt i spelet');
  assert.equal(getStoryProgressStageLabel(64), 'Mitt i spelet');
  assert.equal(getStoryProgressStageLabel(65), 'Närmar sig slutet');
  assert.equal(getStoryProgressStageLabel(99), 'Närmar sig slutet');
  assert.equal(getStoryProgressStageLabel(100), 'Klar');
});

test('gamingGoalEngine: calculateProgress uses story_progress percent and prefers todos', () => {
  const withPercent = makeGame({ story_progress: '42%' });
  const percentInfo = GamingGoalEngine.calculateProgress(withPercent);
  assert.equal(percentInfo.percentage, 42);
  assert.equal(percentInfo.hasTasks, false);
  assert.equal(percentInfo.displaySubtext, 'Main story · 42%');

  const playingWithoutProgress = makeGame({ story_progress: null });
  const emptyInfo = GamingGoalEngine.calculateProgress(playingWithoutProgress);
  assert.equal(emptyInfo.percentage, 0);
  assert.equal(emptyInfo.hasTasks, false);

  const withTodos = makeGame({
    story_progress: '42%',
    todos: [
      { id: '1', title: 'Chapter 1', isDone: true, order: 1 },
      { id: '2', title: 'Chapter 2', isDone: true, order: 2 },
      { id: '3', title: 'Chapter 3', isDone: true, order: 3 },
      { id: '4', title: 'Chapter 4', isDone: false, order: 4 },
    ],
  });
  const todoInfo = GamingGoalEngine.calculateProgress(withTodos);
  assert.equal(todoInfo.hasTasks, true);
  assert.equal(todoInfo.percentage, 75);
});
