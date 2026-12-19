import { store } from "../main.js";
import { embed } from "../util.js";
import { score, toDisplay } from "../score.js";
import { fetchEditors, fetchList } from "../content.js";
import { getRecordPanelState } from "../records.js";

import Spinner from "../components/Spinner.js";
import LevelAuthors from "../components/List/LevelAuthors.js";

const roleIconMap = {
    owner: "crown",
    admin: "user-gear",
    helper: "user-shield",
    dev: "code",
    trial: "user-lock",
};

const recordTypes = ['TAS', 'RTA'];

export default {
    components: { Spinner, LevelAuthors },
    template: `
        <main v-if="loading">
            <Spinner></Spinner>
        </main>
        <main v-else class="page-list">
            <div class="list-container">
                <table class="list" v-if="list">
                    <tr v-for="([level, err], i) in list">
                        <td class="rank">
                            <p class="type-label-lg">#{{ i + 1 }}</p>
                        </td>
                        <td class="level" :class="{ 'active': selected == i, 'error': !level }">
                            <button @click="selectLevel(i)">
                                <span class="type-label-lg">{{ level?.name || \`Error (\${err}.json)\` }}</span>
                            </button>
                        </td>
                    </tr>
                </table>
            </div>
            <div class="level-container">
                <div class="level" v-if="level">
                    <h1>{{ level.name }}</h1>
                    <LevelAuthors :author="level.author" :creators="level.creators"></LevelAuthors>
                    <iframe class="video" id="videoframe" :src="video" frameborder="0"></iframe>
                    <ul class="stats">
                        <li>
                            <div class="type-title-sm">Points when completed</div>
                            <p>{{ score(selected + 1, [0,0,0,1], [0,0,0,1]) }}</p>
                        </li>
                        <li>
                            <div class="type-title-sm">ID</div>
                            <p>{{ level.id }}</p>
                        </li>
                    </ul>
                    <div class="records-panel">
                        <div class="records-header">
                            <h2 class="records-heading">Records</h2>
                            <div class="category-switch" role="group" aria-label="Record category">
                                <button v-for="type in recordTypes" :key="type" :class="{ active: activeRecordType === type }" :aria-pressed="activeRecordType === type" @click="selectedRecordType = type">{{ type }}</button>
                            </div>
                        </div>
                        <p v-if="rtaRecordsClosed" class="records-notice" role="status">Not Accepting RTA Records</p>
                        <section class="records-group" :aria-label="activeRecordType + ' records'">
                            <table v-if="recordGroups[activeRecordType].length || activeRecordType !== 'RTA' || !rtaRecordsClosed" class="records">
                                <thead>
                                    <tr>
                                        <th scope="col">Time</th>
                                        <th scope="col">User</th>
                                        <th scope="col" aria-label="World record"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-if="!recordGroups[activeRecordType].length"><td colspan="3" class="records-empty">No {{ activeRecordType }} records yet.</td></tr>
                                    <tr v-for="(record, index) in recordGroups[activeRecordType]" :key="index" class="record">
                                        <td class="time"><p>{{ toDisplay(record.time) }}</p></td>
                                        <td class="user">
                                            <a v-if="record.link" :href="record.link" target="_blank" rel="noopener" class="type-label-lg">{{ record.user }}</a>
                                            <span v-else class="type-label-lg">{{ record.user }}</span>
                                            <img v-if="record.mobile" :src="\`/assets/phone-landscape\${store.dark ? '-dark' : ''}.svg\`" alt="Mobile">
                                        </td>
                                        <td class="record-type"><span v-if="record.wr" class="type-label-lg" title="World record">WR</span><span v-else aria-label="Not a world record">-</span></td>
                                    </tr>
                                </tbody>
                            </table>
                        </section>
                    </div>
                </div>
                <div v-else class="level" style="height: 100%; justify-content: center; align-items: center;">
                    <p>(ノಠ益ಠ)ノ彡┻━┻</p>
                </div>
            </div>
            <div class="meta-container">
                <div class="meta">
                    <div class="errors" v-show="errors.length > 0">
                        <p class="error" v-for="error of errors">{{ error }}</p>
                    </div>
                    <div class="og">
                        <p class="type-label-md">Website layout made by <a href="https://tsl.pages.dev/" target="_blank">TheShittyList</a></p>
                    </div>
                    <template v-if="editors">
                        <h3>List Editors</h3>
                        <ol class="editors">
                            <li v-for="editor in editors">
                                <img :src="\`/assets/\${roleIconMap[editor.role]}\${store.dark ? '-dark' : ''}.svg\`" :alt="editor.role">
                                <a v-if="editor.link" class="type-label-lg link" target="_blank" :href="editor.link">{{ editor.name }}</a>
                                <p v-else>{{ editor.name }}</p>
                            </li>
                        </ol>
                    </template>
                </div>
            </div>
        </main>
    `,
    data: () => ({
        list: [],
        editors: [],
        loading: true,
        selected: 0,
        selectedRecordType: null,
        errors: [],
        roleIconMap,
        recordTypes,
        store
    }),
    computed: {
        level() {
            return this.list?.[this.selected]?.[0];
        },
        recordPanel() {
            return getRecordPanelState(this.level, this.selectedRecordType);
        },
        recordGroups() {
            return this.recordPanel.groups;
        },
        rtaRecordsClosed() {
            return this.recordPanel.rtaRecordsClosed;
        },
        activeRecordType() {
            return this.recordPanel.activeRecordType;
        },
        video() {
            return this.level ? embed(this.level.video) : '';
        },
    },
    async mounted() {
        // Hide loading spinner
        this.list = await fetchList();
        this.editors = await fetchEditors();

        // Error handling
        if (!this.list) {
            this.errors = [
                "Failed to load list. Retry in a few minutes or notify list staff.",
            ];
        } else {
            this.errors.push(
                ...this.list
                    .filter(([_, err]) => err)
                    .map(([_, err]) => {
                        return `Failed to load level. (${err}.json)`;
                    })
            );
            if (!this.editors) {
                this.errors.push("Failed to load list editors.");
            }
        }

        this.loading = false;
    },
    methods: {
        selectLevel(index) {
            this.selected = index;
            this.selectedRecordType = null;
        },
        embed,
        score,
        toDisplay
    },
};
