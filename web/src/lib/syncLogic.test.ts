import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterGuestGamesForMigration,
  sanitizeUserGamePayload,
  buildCoreUserGamePayload,
  normalizeLocalGame,
} from './gamePayload';

test('filterGuestGamesForMigration: never resurrects cached cloud games that have user_id', () => {
  const localGames: any[] = [
    {
      id: 'cloud-deleted-on-ios',
      user_id: 'user-123',
      title: 'Deleted Wishlist Game',
      igdb_id: 999,
      platforms: ['PC'],
      genres: [],
      developers: [],
      status: 'notStarted',
      is_owned: false,
      notes: '',
      todos: [],
    },
    {
      id: 'guest-new-game',
      title: 'Genuine Guest Game',
      igdb_id: 555,
      platforms: ['PS5'],
      genres: [],
      developers: [],
      status: 'notStarted',
      is_owned: false,
      notes: '',
      todos: [],
    },
    {
      id: 'guest-duplicate-by-title',
      title: '  existing remote game ',
      igdb_id: 777,
      platforms: ['PC'],
      genres: [],
      developers: [],
      status: 'notStarted',
      is_owned: true,
      notes: '',
      todos: [],
    },
    {
      id: 'guest-duplicate-by-igdb',
      title: 'Different Edition Name',
      igdb_id: 888,
      platforms: ['PC'],
      genres: [],
      developers: [],
      status: 'notStarted',
      is_owned: true,
      notes: '',
      todos: [],
    },
  ];

  const remoteGames = [
    { title: 'Existing Remote Game', igdb_id: 111 },
    { title: 'Another Game', igdb_id: 888 },
  ];

  const toMigrate = filterGuestGamesForMigration(localGames, remoteGames);
  assert.equal(toMigrate.length, 1);
  assert.equal(toMigrate[0].id, 'guest-new-game');
});

test('gamePayload: clearing platforms to [] sets platform to null and preserves cleared nullable fields', () => {
  const payload = sanitizeUserGamePayload({
    platforms: [],
    completed_year: null,
    completed_date: null,
    story_progress: null,
    rating: null,
  });

  assert.deepEqual(payload.platforms, []);
  assert.equal(payload.platform, null);
  assert.equal(payload.completed_year, null);
  assert.equal(payload.completed_date, null);
  assert.equal(payload.story_progress, null);
  assert.equal(payload.rating, null);

  const corePayload = buildCoreUserGamePayload({
    platforms: [],
    rating: null,
  });

  assert.deepEqual(corePayload.platforms, []);
  assert.equal(corePayload.platform, null);
  assert.equal(corePayload.rating, null);
});

test('normalizeLocalGame: explicit wishlist game stays unowned even if stale story_progress exists in meta', () => {
  const wishlistWithStaleMeta = normalizeLocalGame({
    id: 'wish-1',
    title: 'Wishlisted After Play',
    status: 'notStarted',
    is_owned: false,
    is_backlog: false,
    notes: '<!--GS_META:{"story_progress":"justStarted","is_owned":false,"is_backlog":false}-->',
    todos: [],
  });

  assert.equal(wishlistWithStaleMeta.is_owned, false);
  assert.equal(wishlistWithStaleMeta.is_backlog, false);

  const ownedGame = normalizeLocalGame({
    id: 'owned-1',
    title: 'Active Game',
    status: 'playing',
    is_owned: false,
    is_backlog: false,
    notes: '',
    todos: [],
  });

  assert.equal(ownedGame.is_owned, true);
});
