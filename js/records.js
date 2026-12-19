import { toMillis } from './score.js';

const recordTypes = { TAS: 'TAS', RTA: 'RTA', WR: 'RTA' };

export function normalizeRecord(record) {
    const name = record.user.trim();
    const suffix = name.match(/\s*[\[({]\s*(TAS|RTA|WR)\s*[\])}]\s*$/i);
    const type = suffix?.[1].toUpperCase();
    const explicitType = typeof record.type === 'string' ? record.type.trim().toUpperCase() : '';

    return {
        ...record,
        user: suffix ? name.slice(0, suffix.index).trim() : name,
        type: recordTypes[explicitType] || (record.tas === true ? 'TAS' : recordTypes[type]) || 'RTA',
        wr: record.wr === true || explicitType === 'WR' || type === 'WR',
    };
}

export function compareRecordTimes(a, b) {
    const aTime = toMillis(a.time);
    const bTime = toMillis(b.time);
    if (aTime < 0 || bTime < 0) {
        return aTime === bTime ? 0 : aTime < 0 ? 1 : -1;
    }
    if (a.rank !== undefined && b.rank !== undefined && a.rank !== b.rank) {
        return a.rank - b.rank;
    }
    return aTime - bTime;
}

export function groupRecords(records = [], markWR = true) {
    const groups = { TAS: [], RTA: [] };

    (records || []).forEach((record) => {
        const normalized = normalizeRecord(record);
        groups[normalized.type].push(normalized);
    });

    Object.values(groups).forEach((group) => {
        group.sort(compareRecordTimes);
        const fastest = toMillis(group[0]?.time);
        if (markWR && fastest > 0) {
            group.forEach((record) => {
                record.wr = record.wr || toMillis(record.time) === fastest;
            });
        }
    });

    return groups;
}

export function getRecordPanelState(level, selectedRecordType) {
    const groups = groupRecords(level?.records);
    const rtaRecordsClosed = level?.acceptingRTARecords === false;
    const activeRecordType = selectedRecordType || (
        groups.TAS.length || (!groups.RTA.length && !rtaRecordsClosed) ? 'TAS' : 'RTA'
    );

    return { groups, rtaRecordsClosed, activeRecordType };
}
