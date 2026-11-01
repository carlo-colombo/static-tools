/* Top-10 local scores. */
export default {
    name: 'Leaderboard',
    props: {
        scores: { type: Array, required: true }
    },
    template: `
        <div class="section-panel" style="text-align: center">
            <div class="section-title" style="justify-content: center">Top Wingspan Pocket Scores</div>
            <table class="score-table">
                <thead>
                    <tr>
                        <th>Rank</th>
                        <th>Player Score</th>
                        <th>Automa Score</th>
                        <th>Outcome</th>
                        <th>Date</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="(entry, index) in scores" :key="index">
                        <td>{{ index + 1 }}</td>
                        <td style="font-weight: bold; color: var(--accent-green)">{{ entry.playerScore }}</td>
                        <td style="color: var(--accent-rose)">{{ entry.automaScore }}</td>
                        <td :style="{ fontWeight: 'bold', color: entry.outcome === 'Win' ? 'var(--accent-green)' : 'var(--accent-rose)' }">
                            {{ entry.outcome }}
                        </td>
                        <td>{{ entry.date }}</td>
                    </tr>
                    <tr v-if="!scores.length">
                        <td colspan="5">No scores saved yet. Complete a game!</td>
                    </tr>
                </tbody>
            </table>
        </div>
    `
};
