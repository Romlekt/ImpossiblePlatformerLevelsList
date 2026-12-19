import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { afterEach, test } from 'node:test';
import { fetchLeaderboard, fetchList, rankLeaderboard } from '../js/content.js';
import { getRecordPanelState, groupRecords, normalizeRecord } from '../js/records.js';
import { score, toDisplay, toMillis } from '../js/score.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
    globalThis.fetch = originalFetch;
});

function mockLevels(levels) {
    globalThis.fetch = async (url) => {
        if (url === '/data/_list.json') {
            return { ok: true, json: async () => Object.keys(levels) };
        }
        const name = decodeURIComponent(url.slice('/data/'.length, -'.json'.length));
        if (!(name in levels)) {
            return { ok: false, status: 404 };
        }
        return { ok: true, json: async () => levels[name] };
    };
}

function record(user, time, extra = {}) {
    return { user, time, link: 'https://example.com', ...extra };
}

test('normalizes legacy TAS names and explicit record categories', () => {
    assert.deepEqual(normalizeRecord(record('Melting Ice {TAS}', [0, 3, 2, 387])), {
        user: 'Melting Ice', time: [0, 3, 2, 387], link: 'https://example.com', type: 'TAS', wr: false,
    });
    assert.equal(normalizeRecord(record('Player [RTA]', [])).user, 'Player');
    assert.equal(normalizeRecord(record('Player (WR)', [])).wr, true);
    assert.equal(normalizeRecord(record('Player', [], { type: 'tas' })).type, 'TAS');
    assert.equal(normalizeRecord(record('Player', [], { tas: true })).type, 'TAS');
    assert.equal(normalizeRecord(record('Player', [], { type: 'WR' })).type, 'RTA');
    assert.equal(normalizeRecord(record('Player', [])).type, 'RTA');
});

test('separates categories, sorts fastest first and marks tied world records in each', () => {
    const groups = groupRecords([
        record('Slow RTA', [0, 0, 3, 0]),
        record('Slow TAS', [0, 0, 2, 0], { type: 'TAS' }),
        record('Fast RTA', [0, 0, 1, 0]),
        record('Fast TAS', [0, 0, 0, 500], { type: 'TAS' }),
        record('Tied TAS', [0, 0, 0, 500], { type: 'TAS' }),
    ]);
    assert.deepEqual(groups.TAS.map(({ user, wr }) => [user, wr]), [
        ['Fast TAS', true], ['Tied TAS', true], ['Slow TAS', false],
    ]);
    assert.deepEqual(groups.RTA.map(({ user, wr }) => [user, wr]), [
        ['Fast RTA', true], ['Slow RTA', false],
    ]);
    assert.deepEqual(groupRecords(), { TAS: [], RTA: [] });
});

test('marks closed RTA records while keeping category selection and existing records independent', () => {
    const rta = record('RTA player', [0, 0, 2, 0]);
    const tas = record('TAS player', [0, 0, 1, 0], { type: 'TAS' });
    assert.deepEqual(getRecordPanelState(undefined, null), {
        groups: { TAS: [], RTA: [] }, rtaRecordsClosed: false, activeRecordType: 'TAS',
    });
    assert.equal(getRecordPanelState({ acceptingRTARecords: true }, null).rtaRecordsClosed, false);
    assert.equal(getRecordPanelState({ records: [rta] }, null).activeRecordType, 'RTA');
    assert.deepEqual(getRecordPanelState({ acceptingRTARecords: false }, null), {
        groups: { TAS: [], RTA: [] }, rtaRecordsClosed: true, activeRecordType: 'RTA',
    });
    const closed = { acceptingRTARecords: false, records: [tas] };
    assert.equal(getRecordPanelState(closed, null).activeRecordType, 'TAS');
    assert.equal(getRecordPanelState(closed, 'RTA').activeRecordType, 'RTA');
    assert.equal(getRecordPanelState(closed, 'RTA').rtaRecordsClosed, true);
    const historical = getRecordPanelState({ acceptingRTARecords: false, records: [rta] }, null);
    assert.equal(historical.activeRecordType, 'RTA');
    assert.equal(historical.groups.RTA[0].user, 'RTA player');
});

test('Nautical Nightmare closes RTA records without hiding them from the leaderboard if already present', async () => {
    const nautical = JSON.parse(await readFile(new URL('../data/Nautical Nightmares.json', import.meta.url), 'utf8'));
    assert.equal(nautical.name, 'Nautical Nightmare');
    assert.equal(nautical.acceptingRTARecords, false);
    assert.deepEqual(nautical.records, []);
    mockLevels({
        'Nautical Nightmares': { ...nautical, records: [record('Player', [0, 0, 1, 0])] },
        'Open level': { name: 'Open level', records: [record('Player', [0, 0, 1, 0], { type: 'TAS' })] },
    });
    const list = await fetchList();
    assert.equal(list[0][0].acceptingRTARecords, false);
    assert.equal(list[1][0].acceptingRTARecords, undefined);
    const [leaderboard] = await fetchLeaderboard();
    assert.equal(leaderboard[0].groups.RTA[0].level, 'Nautical Nightmare');
    assert.equal(leaderboard[0].groups.RTA[0].score, 100);
    assert.equal(leaderboard[0].groups.TAS[0].level, 'Open level');
});

test('loads ranked levels, computes leaderboard from fastest time and groups player records', async () => {
    mockLevels({
        'First level': { name: 'First level', records: [
            record('Slow', [0, 0, 4, 0]),
            record('Player {TAS}', [0, 0, 1, 0]),
            record('player', [0, 0, 2, 0]),
        ] },
        'Second level': { name: 'Second level', records: [
            record('Player', [0, 0, 5, 0]),
        ] },
        'Empty level': { name: 'Empty level' },
    });
    const list = await fetchList();
    assert.deepEqual(list[0][0].records.map(({ user }) => user), ['Player', 'player', 'Slow']);
    assert.deepEqual(list[2][0].records, []);

    const [leaderboard, errors] = await fetchLeaderboard();
    assert.deepEqual(errors, []);
    assert.deepEqual(leaderboard.map(({ user }) => user), ['Player', 'Slow']);
    const player = leaderboard[0];
    assert.equal(player.records.length, 3);
    assert.equal(player.groups.TAS.length, 1);
    assert.equal(player.groups.RTA.length, 2);
    assert.equal(player.groups.RTA[0].wr, true);
    assert.equal(player.groups.RTA[1].wr, true);
    assert.equal(player.records[0].score, score(1, [0, 0, 1, 0], [0, 0, 1, 0]));
    assert.equal(player.records[1].score, score(1, [0, 0, 2, 0], [0, 0, 2, 0]));
    assert.equal(leaderboard[1].records[0].score, score(1, [0, 0, 4, 0], [0, 0, 2, 0]));
});

test('ranks TAS and RTA independently and keeps separate player totals', async () => {
    mockLevels({
        First: { name: 'First', records: [
            record('TAS player', [0, 0, 1, 0], { type: 'TAS' }),
            record('RTA player', [0, 0, 2, 0]),
            record('Both', [0, 0, 3, 0]),
            record('Both', [0, 0, 4, 0], { type: 'TAS' }),
        ] },
        Second: { name: 'Second', records: [
            record('RTA player', [0, 0, 1, 0]),
        ] },
    });
    const [players] = await fetchLeaderboard();
    assert.deepEqual(rankLeaderboard(players, 'RTA').map(({ user }) => user), ['RTA player', 'Both']);
    assert.deepEqual(rankLeaderboard(players, 'TAS').map(({ user }) => user), ['TAS player', 'Both']);
    const rta = players.find(({ user }) => user === 'RTA player');
    const tas = players.find(({ user }) => user === 'TAS player');
    const both = players.find(({ user }) => user === 'Both');
    assert.equal(rta.totals.TAS, 0);
    assert.equal(tas.totals.RTA, 0);
    assert.equal(rta.totals.RTA, 100 + score(2, [0, 0, 1, 0], [0, 0, 1, 0]));
    assert.equal(both.totals.RTA, score(1, [0, 0, 3, 0], [0, 0, 2, 0]));
    assert.equal(both.totals.TAS, score(1, [0, 0, 4, 0], [0, 0, 1, 0]));
    assert.equal(both.total, Math.round((both.totals.RTA + both.totals.TAS) * 1000) / 1000);
});

test('handles empty and failed leaderboard data', async () => {
    mockLevels({ Empty: { name: 'Empty', records: [] } });
    assert.deepEqual(await fetchLeaderboard(), [[], []]);
    globalThis.fetch = async () => ({ ok: false, status: 404 });
    assert.deepEqual(await fetchLeaderboard(), [[], ['the list']]);
    assert.equal(await fetchList(), null);
});

test('preserves invalid times without affecting fastest records or scoring', () => {
    const groups = groupRecords([
        record('Invalid', null),
        record('Valid', [0, 0, 1, 0]),
    ]);
    assert.deepEqual(groups.RTA.map(({ user, wr }) => [user, wr]), [
        ['Valid', true], ['Invalid', false],
    ]);
    assert.equal(toMillis(null), -1);
    assert.equal(toDisplay(null), 'Invalid Time');
    assert.equal(toDisplay([0, 3, 2, 387]), '00:03:02.387');
    assert.equal(toDisplay([12, 34, 56, 7]), '12:34:56.007');
    assert.equal(toDisplay([0, 0, 0, 0]), '00:00:00.000');
    assert.equal(score(1, [0, 0, 0, 0], [0, 0, 0, 0]), 0);
});
