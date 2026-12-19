import { fetchLeaderboard, rankLeaderboard } from '../content.js';
import { localize } from '../util.js';
import { toDisplay } from '../score.js';

import Spinner from '../components/Spinner.js';

const recordTypes = ['RTA', 'TAS'];

export default {
    components: {
        Spinner,
    },
    data: () => ({
        leaderboard: [],
        loading: true,
        selectedUser: null,
        activeRecordType: 'RTA',
        err: [],
        recordTypes,
    }),
    template: `
        <main v-if="loading">
            <Spinner></Spinner>
        </main>
        <main v-else class="page-leaderboard-container">
            <div class="page-leaderboard">
                <div class="error-container">
                    <p class="error" v-if="err.length > 0">
                        Leaderboard may be incorrect, as the following levels could not be loaded: {{ err.join(', ') }}
                    </p>
                </div>
                <div class="board-container">
                    <div class="board-header">
                        <h2>Leaderboard</h2>
                        <div class="category-switch" role="group" aria-label="Leaderboard category">
                            <button v-for="type in recordTypes" :key="type" :class="{ active: activeRecordType === type }" :aria-pressed="activeRecordType === type" @click="activeRecordType = type">{{ type }}</button>
                        </div>
                    </div>
                    <table class="board">
                        <thead>
                            <tr>
                                <th scope="col" class="rank">Rank</th>
                                <th scope="col" class="total">Points</th>
                                <th scope="col" class="user">User</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-if="!rankedPlayers.length">
                                <td colspan="3" class="board-empty">No {{ activeRecordType }} leaderboard entries yet.</td>
                            </tr>
                            <tr v-for="(ientry, i) in rankedPlayers" :key="ientry.user">
                                <td class="rank">
                                    <p class="type-label-lg">#{{ i + 1 }}</p>
                                </td>
                                <td class="total">
                                    <p class="type-label-lg">{{ localize(ientry.totals[activeRecordType]) }}</p>
                                </td>
                                <td class="user" :class="{ 'active': entry.user === ientry.user }">
                                    <button @click="selectedUser = ientry.user" :aria-pressed="entry.user === ientry.user">
                                        <span class="type-label-lg">{{ ientry.user }}</span>
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div v-if="entry" class="player-container">
                    <div class="player">
                        <div class="player-summary">
                            <h1><span class="player-rank">#{{ entryRank }}</span> {{ entry.user }}</h1>
                            <div class="player-totals">
                                <div v-for="type in recordTypes" :key="type" class="player-total">
                                    <span class="type-label-sm">{{ type }} Points</span>
                                    <strong>{{ localize(entry.totals[type]) }}</strong>
                                </div>
                            </div>
                        </div>
                        <h2>Records ({{ entry.records.length }})</h2>
                        <div class="player-records-grid">
                            <section v-for="type in recordTypes" :key="type" class="player-records" :aria-label="type + ' records'">
                                <div class="player-records-heading">
                                    <h3>{{ type }}</h3>
                                    <span class="type-label-sm">{{ entry.groups[type].length }} {{ entry.groups[type].length === 1 ? 'record' : 'records' }}</span>
                                </div>
                                <table v-if="entry.groups[type].length" class="table">
                                    <thead>
                                        <tr>
                                            <th scope="col" class="rank">Rank</th>
                                            <th scope="col" class="level">Level / Time</th>
                                            <th scope="col" class="score">Points</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr v-for="(score, index) in entry.groups[type]" :key="index">
                                            <td class="rank"><p>#{{ score.rank }}</p></td>
                                            <td class="level">
                                                <a v-if="score.link" class="type-label-lg" target="_blank" rel="noopener" :href="score.link">{{ score.level }}</a>
                                                <span v-else class="type-label-lg">{{ score.level }}</span>
                                                <p class="time"><span>{{ toDisplay(score.time) }}</span> <span v-if="score.wr" class="record-wr type-label-sm" title="World record">WR</span></p>
                                            </td>
                                            <td class="score"><p>+{{ localize(score.score) }}</p></td>
                                        </tr>
                                    </tbody>
                                </table>
                                <p v-else class="player-records-empty">No {{ type }} records.</p>
                            </section>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    `,
    computed: {
        rankedPlayers() {
            return rankLeaderboard(this.leaderboard, this.activeRecordType);
        },
        entry() {
            return this.rankedPlayers.find((entry) => entry.user === this.selectedUser) || this.rankedPlayers[0];
        },
        entryRank() {
            return this.rankedPlayers.indexOf(this.entry) + 1;
        },
    },
    async mounted() {
        const [leaderboard, err] = await fetchLeaderboard();
        this.leaderboard = leaderboard;
        this.err = err;
        if (!rankLeaderboard(leaderboard, 'RTA').length && rankLeaderboard(leaderboard, 'TAS').length) {
            this.activeRecordType = 'TAS';
        }
        // Hide loading spinner
        this.loading = false;
    },
    methods: {
        localize,
        toDisplay
    },
};
