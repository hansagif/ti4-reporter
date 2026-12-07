function getLeagueProgress(rows) {
    const games = new Map();
    for (const row of rows) {
        if (!row.game_id || !['scheduled', 'ongoing', 'finished', 'abandoned'].includes(row.status)) {
            throw new Error('Cannot calculate league progress: a game has a missing ID or invalid status.');
        }
        if (games.has(row.game_id) && games.get(row.game_id) !== row.status) {
            throw new Error(`Cannot calculate league progress: ${row.game_id} has conflicting statuses.`);
        }
        games.set(row.game_id, row.status);
    }
    const statuses = [...games.values()];
    const finished = statuses.filter(status => status === 'finished').length;
    const ongoing = statuses.filter(status => status === 'ongoing').length;
    return { total: games.size, finished, ongoing, remaining: games.size - finished - ongoing };
}

function renderLeagueProgress(rows) {
    const { total, finished, ongoing, remaining } = getLeagueProgress(rows);
    const container = document.getElementById('league-progress');
    if (!total) {
        container.innerHTML = '<h2>League progress</h2><p>No games available yet.</p>';
        return;
    }
    const finishedPercent = finished / total * 100;
    const ongoingPercent = ongoing / total * 100;
    container.innerHTML = `
        <div class="league-progress-heading">
            <div><h2>League progress</h2><p>${finished} of ${total} games finished</p></div>
            <div class="league-progress-percent">${Math.round(finishedPercent)}% <span>complete</span></div>
        </div>
        <div class="league-progress-track" role="progressbar" aria-label="League progress"
            aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${finished}"
            aria-valuetext="${finished} finished, ${ongoing} ongoing, ${remaining} remaining, out of ${total} games">
            <div class="league-progress-finished" style="width:${finishedPercent}%"></div>
            <div class="league-progress-ongoing" style="width:${ongoingPercent}%"></div>
        </div>
        <div class="league-progress-legend">
            <span><i class="league-progress-dot finished" aria-hidden="true"></i><strong>${finished}</strong> finished</span>
            <span><i class="league-progress-dot ongoing" aria-hidden="true"></i><strong>${ongoing}</strong> ongoing</span>
            <span><i class="league-progress-dot remaining" aria-hidden="true"></i><strong>${remaining}</strong> remaining</span>
        </div>`;
}
