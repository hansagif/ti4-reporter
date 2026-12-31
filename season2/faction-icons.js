// Asset filenames from AsyncTI4/TI4_map_generator_bot (see README attribution).
const FACTION_ICONS = {
    'Arborec': 'arborec', 'Argent Flight': 'argent', 'Barony of Letnev': 'letnev',
    'Clan of Saar': 'saar', 'Council Keleres': 'keleres', 'Crimson': 'crimson',
    'Deepwrought Scholarate': 'deepwrought', 'Emirates of Hacan': 'hacan',
    'Empyrean': 'empyrean', 'Federation of Sol': 'sol', 'Firmament': 'firmament',
    'Ghosts of Creuss': 'ghost', 'L1Z1X Mindnet': 'l1z1x',
    'Mahact Gene-Sorcerers': 'mahact', 'Mentak Coalition': 'mentak',
    'Naalu Collective': 'naalu', 'Naaz-Rokha Alliance': 'naaz', 'Nekro Virus': 'nekro',
    'Nomad': 'nomad', 'Regal Authority of Ral-Nel': 'ralnel',
    "Sardakk N'orr": 'sardakk', 'The Last Bastion': 'bastion', 'Titans of Ul': 'titans',
    'Universities of Jol-Nar': 'jolnar', "Vuil'raith Cabal": 'cabal',
    'Winnu': 'winnu', 'Xxcha Kingdom': 'xxcha', 'Yin Brotherhood': 'yin',
    'Yssaril Tribes': 'yssaril', 'Embers of Muaat': 'muaat'
};

function standingsParticipation(rows, player) {
    const played = rows.filter(row => row.player_name === player
        && (row.status === 'ongoing' || row.status === 'finished'));
    const finishedRaces = played.filter(row => row.status === 'finished');
    const recordedTurns = finishedRaces.filter(row =>
        row.turns != null && String(row.turns).trim() !== ''
        && Number.isSafeInteger(Number(row.turns)) && Number(row.turns) >= 0);
    const timedGames = recordedTurns.filter(row =>
        Number(row.turns) > 0 && row.avg_turn_minutes != null
        && String(row.avg_turn_minutes).trim() !== ''
        && Number.isFinite(Number(row.avg_turn_minutes)) && Number(row.avg_turn_minutes) >= 0);
    const totalTurns = recordedTurns.reduce((sum, row) => sum + Number(row.turns), 0);
    const timedTurns = timedGames.reduce((sum, row) => sum + Number(row.turns), 0);
    const totalMinutes = timedGames.reduce((sum, row) =>
        sum + Number(row.turns) * Number(row.avg_turn_minutes), 0);
    return {
        startedGames: played.filter(row => row.status === 'ongoing').length,
        activeRaces: played.filter(row => row.status === 'ongoing'),
        finishedRaces,
        winningRaces: played.filter(row => row.status === 'finished' && row.winner === 'true'),
        racesPlayed: [...new Set(played.map(row => row.race).filter(Boolean))].sort(),
        recordedTurnGames: recordedTurns.length,
        totalTurns,
        avgTurns: recordedTurns.length ? totalTurns / recordedTurns.length : null,
        timedGames: timedGames.length,
        avgTurnMinutes: timedTurns ? totalMinutes / timedTurns : null
    };
}

function formatAverageTurnTime(minutes) {
    if (minutes === null) return '-';
    const rounded = Math.round(minutes);
    return `${Math.floor(rounded / 60)}h ${String(rounded % 60).padStart(2, '0')}m`;
}

function historicalPlayerNote(row) {
    if (!row.played_by || row.played_by === row.player_name) return '';
    return ` (played by ${row.played_by})`;
}

function escapePlayerText(value) {
    return String(value).replace(/[&<>"']/g, c =>
        ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

function renderFactionIcons(races, context = '') {
    return races.length ? `<div class="faction-icons">${races.map(entry => {
        const race = typeof entry === 'string' ? entry : entry.race;
        const name = race || 'Race TBD';
        const label = escapePlayerText(typeof entry === 'string' ? name
            : `${context}: ${name} - ${entry.game_name || entry.game_id}${historicalPlayerNote(entry)}`);
        const icon = FACTION_ICONS[race];
        return icon
            ? `<span class="faction-icon" tabindex="0" aria-label="${label}"><img src="../assets/factions/${icon}.png" alt="${label}" width="30" height="30"><span role="tooltip">${label}</span></span>`
            : `<span>${label}</span>`;
    }).join('')}</div>` : '-';
}
