const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'season2/league-progress.js'), 'utf8');

function setup() {
    const container = { innerHTML: '' };
    const context = vm.createContext({ document: { getElementById: () => container } });
    vm.runInContext(source, context);
    return { run: script => vm.runInContext(script, context), container };
}

test('counts distinct games, including ongoing separately from finished', () => {
    const { run, container } = setup();
    run(`globalThis.rows = Array.from({length: 13}, (_, i) =>
        Array.from({length: 6}, () => ({
            game_id: 'G' + i,
            status: i < 2 ? 'finished' : i < 5 ? 'ongoing' : 'scheduled'
        }))).flat()`);
    const result = run('getLeagueProgress(rows)');
    assert.equal(result.total, 13);
    assert.equal(result.finished, 2);
    assert.equal(result.ongoing, 3);
    assert.equal(result.remaining, 8);
    run('renderLeagueProgress(rows)');
    assert.match(container.innerHTML, /2 of 13 games finished/);
    assert.match(container.innerHTML, /15% <span>complete/);
    assert.match(container.innerHTML, /aria-valuetext="2 finished, 3 ongoing, 8 remaining, out of 13 games"/);
    assert.match(container.innerHTML, new RegExp(`width:${2 / 13 * 100}%`));
    assert.match(container.innerHTML, new RegExp(`width:${3 / 13 * 100}%`));
});

test('empty, all-finished and abandoned games are displayed correctly', () => {
    const { run, container } = setup();
    run('renderLeagueProgress([])');
    assert.match(container.innerHTML, /No games available yet/);
    run("renderLeagueProgress([{game_id:'G01', status:'finished'}])");
    assert.match(container.innerHTML, /100% <span>complete/);
    assert.match(container.innerHTML, /width:100%/);
    const result = run("getLeagueProgress([{game_id:'G01', status:'abandoned'}])");
    assert.equal(result.remaining, 1);
    assert.equal(result.finished, 0);
});

test('conflicting or invalid statuses fail explicitly', () => {
    const { run } = setup();
    assert.throws(() => run("getLeagueProgress([{game_id:'G01',status:'ongoing'},{game_id:'G01',status:'finished'}])"), /conflicting statuses/);
    assert.throws(() => run("getLeagueProgress([{game_id:'G01',status:'unknown'}])"), /invalid status/);
    assert.throws(() => run("getLeagueProgress([{status:'ongoing'}])"), /missing ID/);
});

for (const season of ['season2', 'season2-simulation']) {
    test(`${season} includes and renders the shared progress bar`, () => {
        const html = fs.readFileSync(path.join(root, season, 'index.html'), 'utf8');
        assert.match(html, /id="league-progress"/);
        assert.match(html, /league-progress\.js/);
        assert.match(html, /league-progress\.css/);
        assert.match(html, /renderLeagueProgress\(gamesData\)/);
    });
}
