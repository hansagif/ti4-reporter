const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const icons = fs.readFileSync(path.join(root, 'season2/faction-icons.js'), 'utf8');

function setup(season) {
    const html = fs.readFileSync(path.join(root, season, 'index.html'), 'utf8');
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/init\(\);/, '');
    const tbody = { innerHTML: '' };
    const context = vm.createContext({
        document: {
            querySelector: () => tbody,
            getElementById: () => ({ querySelectorAll: () => [] }),
            addEventListener() {}
        },
        window: { addEventListener() {} }
    });
    vm.runInContext(icons + '\n' + script, context);
    return { run: code => vm.runInContext(code, context), tbody, html };
}

for (const season of ['season2', 'season2-simulation']) {
    test(`${season}: standings assets have matching cache versions`, () => {
        const { html } = setup(season);
        const css = html.match(/href="(?:\.\.\/season2\/)?faction-icons\.css\?v=([^"]+)"/);
        const js = html.match(/src="(?:\.\.\/season2\/)?faction-icons\.js\?v=([^"]+)"/);
        assert.ok(css, 'standings stylesheet must have a cache version');
        assert.ok(js, 'standings script must have a cache version');
        assert.equal(css[1], js[1]);
    });

    test(`${season}: nine columns with race icons and finished-game move statistics`, () => {
        const { run, tbody, html } = setup(season);
        const header = html.match(/<table id="standings-table">([\s\S]*?)<\/thead>/)[1];
        const headers = [...header.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map(match => match[1]);
        assert.deepEqual(headers, ['#', 'Player', 'Win', 'Ongoing Games', 'Finished Games', 'All Races Played', 'Moves / Game', 'Avg Time / Move', 'Total Points']);
        run(`
            playersData = [{player_name: 'Alice'}, {player_name: 'Bob'}];
            gamesData = [
                {player_name:'Alice', game_id:'G01', status:'finished', race:'Arborec', winner:'true', totalPts:15, vp:10, turns:'10', avg_turn_minutes:'60'},
                {player_name:'Alice', game_id:'G02', status:'finished', race:'Arborec', winner:'false', totalPts:8, vp:8, turns:'30', avg_turn_minutes:'20'},
                {player_name:'Alice', game_id:'G03', status:'ongoing', race:'Nomad', totalPts:8, vp:4, turns:'100', avg_turn_minutes:'100'},
                {player_name:'Alice', status:'scheduled', race:'Winnu', totalPts:0, vp:0},
                {player_name:'Alice', status:'abandoned', race:'Crimson', totalPts:0, vp:0}
            ];
            renderStandings();
        `);
        assert.doesNotMatch(tbody.innerHTML, /⭐/u);
        const firstRow = tbody.innerHTML.match(/<tr>([\s\S]*?)<\/tr>/)[1];
        const cells = [...firstRow.matchAll(/<td(?: [^>]*)?>([\s\S]*?)<\/td>/g)].map(match => match[1]);
        assert.equal(cells.length, 9);
        assert.equal(cells[1], 'Alice');
        assert.match(cells[2], /Won: Arborec - G01/);
        assert.doesNotMatch(cells[2], /G02/);
        assert.match(cells[3], /Playing: Nomad - G03/);
        assert.match(cells[4], /Finished: Arborec - G01/);
        assert.match(cells[4], /Finished: Arborec - G02/);
        assert.equal((cells[4].match(/<img /g) || []).length, 2);
        assert.match(cells[5], /role="tooltip">Arborec/);
        assert.match(cells[5], /role="tooltip">Nomad/);
        assert.equal((cells[5].match(/<img /g) || []).length, 2);
        assert.doesNotMatch(tbody.innerHTML, /Winnu|Crimson/);
        assert.match(cells[6], /20\.0 avg/);
        assert.match(cells[6], /40 total/);
        assert.equal(cells[7], '0h 30m');
        assert.equal(cells[8], '23');
        assert.match(tbody.innerHTML, /Bob/);
        assert.equal(run('renderStandings._sortKey'), 'totalPts');
        assert.match(html, /colspan="9"/);
    });

    test(`${season}: excludes missing records, retains zero values and rounds weighted time`, () => {
        const { run } = setup(season);
        const result = run(`standingsParticipation([
            {player_name:'Alice', status:'finished', turns:'10', avg_turn_minutes:'61'},
            {player_name:'Alice', status:'finished', turns:'30', avg_turn_minutes:'20'},
            {player_name:'Alice', status:'finished', turns:'', avg_turn_minutes:'80'},
            {player_name:'Alice', status:'finished', turns:'0', avg_turn_minutes:'20'},
            {player_name:'Alice', status:'finished', turns:'10', avg_turn_minutes:''},
            {player_name:'Alice', status:'ongoing', turns:'100', avg_turn_minutes:'200'},
            {player_name:'Bob', status:'finished', turns:'10', avg_turn_minutes:'90'}
        ], 'Alice')`);
        assert.equal(result.recordedTurnGames, 4);
        assert.equal(result.totalTurns, 50);
        assert.equal(result.avgTurns, 12.5);
        assert.equal(result.timedGames, 2);
        assert.equal(result.avgTurnMinutes, 30.25);
        assert.equal(run('formatAverageTurnTime(30.25)'), '0h 30m');
        assert.equal(run('formatAverageTurnTime(59.6)'), '1h 00m');
        assert.equal(run('formatAverageTurnTime(null)'), '-');
        const missing = run("standingsParticipation([{player_name:'Alice',status:'finished',turns:'',avg_turn_minutes:''}], 'Alice')");
        assert.equal(missing.avgTurns, null);
        assert.equal(missing.avgTurnMinutes, null);
        const zero = run("standingsParticipation([{player_name:'Alice',status:'finished',turns:'2',avg_turn_minutes:'0'}], 'Alice')");
        assert.equal(zero.avgTurnMinutes, 0);
    });

    test(`${season}: move and time headers sort both directions with missing values last`, () => {
        const html = fs.readFileSync(path.join(root, season, 'index.html'), 'utf8');
        const script = html.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/init\(\);/, '');
        const tbody = { innerHTML: '' };
        const headers = ['avgTurns', 'avgTurnMinutes'].map(key => ({
            dataset: { sort: key }, classList: { add() {}, remove() {} }
        }));
        const context = vm.createContext({
            document: {
                querySelector: () => tbody,
                getElementById: () => ({ querySelectorAll: () => headers }),
                addEventListener() {}
            },
            window: { addEventListener() {} }
        });
        vm.runInContext(icons + '\n' + script, context);
        vm.runInContext(`
            playersData = [{player_name:'Missing'}, {player_name:'Slow'}, {player_name:'Fast'}, {player_name:'Zero'}];
            gamesData = [
                {player_name:'Slow',status:'finished',turns:'40',avg_turn_minutes:'60',winner:'false',vp:0,totalPts:0},
                {player_name:'Fast',status:'finished',turns:'20',avg_turn_minutes:'15',winner:'false',vp:0,totalPts:0},
                {player_name:'Zero',status:'finished',turns:'0',avg_turn_minutes:'0',winner:'false',vp:0,totalPts:0}
            ];
            renderStandings();
        `, context);
        const names = () => [...tbody.innerHTML.matchAll(/<tr>\s*<td>\d+<\/td>\s*<td>([^<]+)<\/td>/g)].map(match => match[1]);
        assert.match(html, /data-sort="avgTurns"/);
        assert.match(html, /data-sort="avgTurnMinutes"/);
        headers[0].onclick();
        assert.deepEqual(names(), ['Slow', 'Fast', 'Zero', 'Missing']);
        headers[0].onclick();
        assert.deepEqual(names(), ['Zero', 'Fast', 'Slow', 'Missing']);
        headers[1].onclick();
        assert.deepEqual(names(), ['Slow', 'Fast', 'Missing', 'Zero']);
        headers[1].onclick();
        assert.deepEqual(names(), ['Fast', 'Slow', 'Missing', 'Zero']);
    });

    test(`${season}: active race icons retain duplicate games and show unassigned races explicitly`, () => {
        const { run } = setup(season);
        const result = run(`standingsParticipation([
            {player_name:'Alice', status:'ongoing', race:'Nomad', game_id:'G01'},
            {player_name:'Alice', status:'ongoing', race:'Nomad', game_id:'G02'},
            {player_name:'Alice', status:'ongoing', race:'', game_id:'G03'},
            {player_name:'Bob', status:'ongoing', race:'Arborec', game_id:'G04'}
        ], 'Alice')`);
        assert.equal(result.startedGames, 3);
        assert.equal(result.activeRaces.length, 3);
        const rendered = run(`renderFactionIcons(${JSON.stringify(result.activeRaces)}, 'Playing')`);
        assert.equal((rendered.match(/<img /g) || []).length, 2);
        assert.match(rendered, /Playing: Nomad - G01/);
        assert.match(rendered, /Playing: Nomad - G02/);
        assert.match(rendered, /Race TBD - G03/);
    });
}

test('all 30 mapped faction assets exist and have PNG signatures', () => {
    const context = vm.createContext({});
    vm.runInContext(icons, context);
    const names = vm.runInContext('Object.values(FACTION_ICONS)', context);
    assert.equal(names.length, 30);
    for (const name of names) {
        const buffer = fs.readFileSync(path.join(root, 'assets/factions', name + '.png'));
        assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    }
});

test('finished game icon identifies the original player for replacement slots', () => {
    const { run } = setup('season2');
    const html = run(`renderFactionIcons([{
        player_name: 'Adrim', played_by: 'vRaul', race: 'Ghosts of Creuss', game_name: 'Meciul 12'
    }], 'Finished')`);
    assert.match(html, /Finished: Ghosts of Creuss - Meciul 12 \(played by vRaul\)/);
});
