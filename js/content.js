import { round, score, compare } from './score.js';
import { compareRecordTimes, groupRecords } from './records.js';

/**
 * Path to directory containing `_list.json` and all levels
 */
const dir = '/data';

export async function fetchList() {
    try {
        const listResult = await fetch(`${dir}/_list.json`);
        if (!listResult.ok) {
            throw new Error(`Failed to load list (${listResult.status}).`);
        }
        const list = await listResult.json();
        return await Promise.all(
            list.map(async (path, rank) => {
                try {
                    const levelResult = await fetch(`${dir}/${encodeURIComponent(path)}.json`);
                    if (!levelResult.ok) {
                        throw new Error(`Failed to load level (${levelResult.status}).`);
                    }
                    const level = await levelResult.json();
                    const groups = groupRecords(level.records);
                    return [
                        {
                            ...level,
                            path,
                            records: Object.values(groups).flat().sort(compareRecordTimes),
                        },
                        null,
                    ];
                } catch {
                    console.error(`Failed to load level #${rank + 1} ${path}.`);
                    return [null, path];
                }
            }),
        );
    } catch {
        console.error(`Failed to load list.`);
        return null;
    }
}

export async function fetchEditors() {
    try {
        const editorsResults = await fetch(`${dir}/_editors.json`);
        const editors = await editorsResults.json();
        return editors;
    } catch {
        return null;
    }
}

export async function fetchLeaderboard() {
    const list = await fetchList();

    const scoreMap = new Map();
    const errs = [];
    if (!list) {
        return [[], ['the list']];
    }
    list.forEach(([level, err], rank) => {
        if (err) {
            errs.push(err);
            return;
        }
        const groups = groupRecords(level.records, false);
        level.records.forEach((record) => {
            const fastest = groups[record.type][0]?.time;
            const key = record.user.toLowerCase();
            if (!scoreMap.has(key)) {
                scoreMap.set(key, { user: record.user, records: [] });
            }
            const entry = scoreMap.get(key);
            entry.records.push({
                rank: rank + 1,
                level: level.name,
                user: record.user,
                time: record.time,
                type: record.type,
                wr: record.wr,
                score: compare(record.time, fastest)
                    ? score(rank + 1, [0, 0, 0, 1], [0, 0, 0, 1])
                    : score(rank + 1, record.time, fastest),
                link: record.link,
            });
        });
    });

    const res = [...scoreMap.values()].map(({ user, records }) => {
        const total = records.reduce((prev, cur) => prev + cur.score, 0);
        const groups = groupRecords(records, false);
        const totals = Object.fromEntries(Object.entries(groups).map(([type, entries]) => [
            type, round(entries.reduce((prev, cur) => prev + cur.score, 0)),
        ]));

        return {
            user,
            total: round(total),
            totals,
            records,
            groups,
        };
    });

    return [res.sort((a, b) => b.total - a.total || a.user.localeCompare(b.user)), errs];
}

export function rankLeaderboard(leaderboard, type) {
    return leaderboard.filter((entry) => entry.groups[type].length)
        .sort((a, b) => b.totals[type] - a.totals[type] || a.user.localeCompare(b.user));
}
