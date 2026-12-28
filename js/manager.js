// ======================================================
// MODO DIRIGENTE (Manager) — carreira comandando um clube
// ======================================================
// Funcionalidade permanente do jogo (menu principal): você escolhe um clube
// de qualquer divisão (Séries A, B, C ou D), escala o time, escolhe formação
// e estilo tático (os mesmos de js/tactics.js) e comanda da área técnica —
// quem joga em campo é a CPU, com a sua tática.
//
// Calendário da temporada, nesta ordem:
//   1) ESTADUAL (curto, no início, com os clubes do estado do seu time)
//   2) BRASILEIRÃO da sua divisão (38 rodadas, turno e returno), com
//      COPA DO BRASIL e LIBERTADORES intercaladas entre as rodadas.
// As outras divisões simulam rodada a rodada, com tabelas consultáveis.
// Fim de temporada: campeões, acesso/rebaixamento entre A↔B↔C↔D (4 sobem,
// 4 descem) e classificados à Libertadores (G4 da Série A).
//
// Mata-matas (Copa do Brasil e Libertadores): ida e volta com mandos
// invertidos, vale o somatório (agregado), SEM regra do gol fora de casa —
// empatou no agregado, vai direto para os pênaltis (sistema de pênaltis do
// próprio jogo; no modo dirigente a disputa roda sozinha e você assiste).
//
// Último compromisso do ano: o MUNDIAL, jogo único entre o campeão da
// Libertadores e o Barcelona (liga provisória "OUTRAS" em js/data/teams.js,
// só nesta versão). Empate no tempo normal = pênaltis, sem prorrogação.
//
// Em cada jogo do seu time você escolhe como participar: JOGAR controlando
// os jogadores (modo 1 jogador do V3), ASSISTIR comandando da área técnica
// (modo treinador) ou SIMULAR o resultado na hora.
//
// Reaproveita o V3: motor de partida no modo COACH, escalação (lineup.js),
// editor de táticas (tactics.js), área técnica (technical-area.js), times e
// cores de js/data/teams.js. Progresso salvo em localStorage.

const MANAGER_STORE_KEY = 'retroSoccerDirigenteCareerV2';
const MANAGER_FORMATIONS = ['4-4-2', '4-3-3', '4-2-4', '4-5-1', '5-4-1', '3-5-2', '3-4-3'];
const MANAGER_DIVISIONS = ['A', 'B', 'C', 'D'];

// Estado de cada clube brasileiro do banco (para o Estadual).
const MANAGER_CLUB_STATE = {
    palmeiras: 'SP', saopaulo: 'SP', corinthians: 'SP', mirassol: 'SP',
    bragantino: 'SP', santos: 'SP', botafogosp: 'SP', saobernardo: 'SP',
    pontepreta: 'SP', novorizontino: 'SP', ituano: 'SP', guarani: 'SP',
    interlimeira: 'SP', ferroviaria: 'SP',
    botafogo: 'RJ', flamengo: 'RJ', fluminense: 'RJ', vasco: 'RJ',
    voltaredonda: 'RJ', madureira: 'RJ', americarj: 'RJ',
    atleticomg: 'MG', cruzeiro: 'MG', americamg: 'MG', athletic: 'MG',
    uberlandia: 'MG', betim: 'MG', tombense: 'MG', democratagv: 'MG',
    gremio: 'RS', internacional: 'RS', juventude: 'RS', ypiranga: 'RS', caxias: 'RS',
    coritiba: 'PR', athleticopr: 'PR', operariopr: 'PR', londrina: 'PR', maringa: 'PR',
    chapecoense: 'SC', avai: 'SC', criciuma: 'SC', figueirense: 'SC',
    brusque: 'SC', barrasc: 'SC',
    bahia: 'BA', vitoria: 'BA',
    fortaleza: 'CE', ceara: 'CE', floresta: 'CE', ferroviarioce: 'CE',
    sport: 'PE', nautico: 'PE', santacruz: 'PE', retrope: 'PE',
    goias: 'GO', vilanova: 'GO', atleticogo: 'GO', anapolis: 'GO',
    remo: 'PA', paysandu: 'PA', tunaluso: 'PA',
    amazonasfc: 'AM', nacionalam: 'AM', manausfc: 'AM',
    maranhao: 'MA', sampaioma: 'MA', motoclub: 'MA',
    crb: 'AL', asaal: 'AL', csaal: 'AL',
    confianca: 'SE', itabaiana: 'SE',
    botafogopb: 'PB', abcrn: 'RN', americarn: 'RN', altospi: 'PI',
    cuiaba: 'MT', gamadf: 'DF', brasiliense: 'DF'
};
const MANAGER_STATE_CHAMPIONSHIP = {
    SP: 'PAULISTA', RJ: 'CARIOCA', MG: 'MINEIRO', RS: 'GAÚCHO',
    PR: 'PARANAENSE', SC: 'CATARINENSE', BA: 'BAIANO', CE: 'CEARENSE',
    PE: 'PERNAMBUCANO', GO: 'GOIANO', PA: 'PARAENSE', AM: 'AMAZONENSE',
    MA: 'MARANHENSE', AL: 'ALAGOANO', SE: 'SERGIPANO', PB: 'PARAIBANO',
    RN: 'POTIGUAR', PI: 'PIAUIENSE', MT: 'MATO-GROSSENSE', DF: 'BRASILIENSE'
};

// Fases de mata-mata intercaladas depois destas rodadas da liga.
const MANAGER_COPA_AFTER_ROUND = [2, 4, 8, 12, 17, 21, 26, 30, 34, 35, 37, 38];
const MANAGER_LIB_AFTER_ROUND = [6, 10, 15, 19, 24, 28, 33, 36];
const MANAGER_COPA_PHASES = ['FASE DE 64', 'FASE DE 32', 'OITAVAS DE FINAL',
    'QUARTAS DE FINAL', 'SEMIFINAL', 'FINAL'];
const MANAGER_LIB_PHASES = ['OITAVAS DE FINAL', 'QUARTAS DE FINAL', 'SEMIFINAL', 'FINAL'];

let managerState = null;
let managerMatchOpponentTactics = null; // lido por resetMatchTactics (tactics.js)
let managerLineupBackHandler = null;    // lido pelo VOLTAR da escalação (lineup.js)
let managerDraftTactics = null;
let managerHubTab = null;               // 'A'|'B'|'C'|'D'|'ESTADUAL'|'COPA'|'LIB'
let managerPickerDivision = 'A';
let managerPlayingTie = null;           // confronto ida/volta em andamento (pênaltis)
let managerPlayingMundial = false;       // Mundial em andamento (empate = pênaltis)
// Adversário fixo do Mundial nesta versão (liga provisória "OUTRAS").
const MANAGER_MUNDIAL_OPPONENT_ID = 'barcelona';

// ------------------------------------------------------
// LÓGICA PURA (sem DOM, testável)
// ------------------------------------------------------
function managerShuffle(arr, rand) {
    const a = arr.slice();
    const rnd = typeof rand === 'function' ? rand : Math.random;
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
}
function managerRoundRobinRounds(teams) {
    const n = teams.length;
    const fixed = teams[0];
    let rotating = teams.slice(1);
    const rounds = [];
    for (let r = 0; r < n - 1; r++) {
        const roundTeams = [fixed].concat(rotating);
        const matches = [];
        for (let i = 0; i < n / 2; i++) {
            let home = roundTeams[i], away = roundTeams[n - 1 - i];
            if (r % 2 === 1) { const t = home; home = away; away = t; }
            matches.push({ home, away, played: false, hg: 0, ag: 0 });
        }
        rounds.push(matches);
        rotating.unshift(rotating.pop());
    }
    return rounds;
}
// Liga: turno e returno (20 times = 38 rodadas).
function managerBuildRounds(teamIds, rand) {
    const turno1 = managerRoundRobinRounds(managerShuffle(teamIds, rand));
    const turno2 = turno1.map(round => round.map(m => ({
        home: m.away, away: m.home, played: false, hg: 0, ag: 0
    })));
    return turno1.concat(turno2);
}
// Estadual: turno único curto (8 times = 7 rodadas).
function managerBuildEstadualRounds(teamIds, rand) {
    return managerRoundRobinRounds(managerShuffle(teamIds, rand));
}

function managerStandingsFromRounds(rounds, teamIds, nameOf) {
    const table = {};
    teamIds.forEach(id => {
        table[id] = { id, pts: 0, pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 };
    });
    rounds.forEach(round => {
        round.forEach(f => {
            if (!f.played) return;
            const h = table[f.home], a = table[f.away];
            if (!h || !a) return;
            h.pj++; a.pj++; h.gf += f.hg; h.ga += f.ag; a.gf += f.ag; a.ga += f.hg;
            if (f.hg > f.ag) { h.w++; h.pts += 3; a.l++; }
            else if (f.hg < f.ag) { a.w++; a.pts += 3; h.l++; }
            else { h.d++; a.d++; h.pts++; a.pts++; }
        });
    });
    const name = typeof nameOf === 'function' ? nameOf : (id => id);
    return Object.values(table).sort((x, y) =>
        (y.pts - x.pts) || (y.w - x.w) ||
        ((y.gf - y.ga) - (x.gf - x.ga)) || (y.gf - x.gf) ||
        String(name(x.id)).localeCompare(String(name(y.id))));
}

// --- Mata-mata ida e volta, agregado, SEM gol fora ---
function managerMakeTie(a, b) {
    // Ida na casa de b, volta (decisão) na casa de a.
    return {
        a, b,
        leg1: { home: b, away: a, hg: 0, ag: 0, played: false },
        leg2: { home: a, away: b, hg: 0, ag: 0, played: false },
        pen: null, winner: null
    };
}
function managerTieAggregate(tie) {
    const goalsFor = (leg, id) => !leg.played ? 0 : (leg.home === id ? leg.hg : leg.ag);
    return {
        a: goalsFor(tie.leg1, tie.a) + goalsFor(tie.leg2, tie.a),
        b: goalsFor(tie.leg1, tie.b) + goalsFor(tie.leg2, tie.b)
    };
}
// Vencedor pelo agregado; empate = null (vai para os pênaltis, sem gol fora).
function managerTieWinnerByAggregate(tie) {
    if (!tie.leg1.played || !tie.leg2.played) return null;
    const agg = managerTieAggregate(tie);
    if (agg.a > agg.b) return tie.a;
    if (agg.b > agg.a) return tie.b;
    return null;
}
function managerNextPhaseTies(ties) {
    const next = [];
    for (let i = 0; i < ties.length; i += 2) {
        next.push(managerMakeTie(ties[i].winner, ties[i + 1].winner));
    }
    return next;
}

// Calendário ordenado da temporada.
function managerBuildCalendar(estadualRounds) {
    const events = [];
    for (let r = 1; r <= estadualRounds; r++) events.push({ type: 'ESTADUAL', round: r });
    for (let r = 1; r <= 38; r++) {
        events.push({ type: 'LIGA', round: r });
        MANAGER_COPA_AFTER_ROUND.forEach((after, i) => {
            if (after === r) events.push({
                type: 'COPA', phase: Math.floor(i / 2), leg: (i % 2) + 1
            });
        });
        MANAGER_LIB_AFTER_ROUND.forEach((after, i) => {
            if (after === r) events.push({
                type: 'LIBERTADORES', phase: Math.floor(i / 2), leg: (i % 2) + 1
            });
        });
    }
    // Fim do ano: Mundial (campeão da Libertadores x Barcelona), jogo único.
    events.push({ type: 'MUNDIAL' });
    return events;
}

// Acesso/rebaixamento: 4 sobem e 4 descem em cada fronteira A↔B↔C↔D.
function managerPromotionRelegation(divisions, tables) {
    const next = {
        A: divisions.A.slice(), B: divisions.B.slice(),
        C: divisions.C.slice(), D: divisions.D.slice()
    };
    const movements = [];
    [['A', 'B'], ['B', 'C'], ['C', 'D']].forEach(([upper, lower]) => {
        const relegated = tables[upper].slice(-4).map(r => r.id);
        const promoted = tables[lower].slice(0, 4).map(r => r.id);
        next[upper] = next[upper].filter(id => relegated.indexOf(id) === -1).concat(promoted);
        next[lower] = next[lower].filter(id => promoted.indexOf(id) === -1).concat(relegated);
        movements.push({ upper, lower, promoted, relegated });
    });
    return { next, movements };
}

function managerPoisson(expected, rand) {
    const rnd = typeof rand === 'function' ? rand : Math.random;
    const limit = Math.exp(-expected);
    let goals = 0, probability = 1;
    do {
        goals++;
        probability *= rnd();
    } while (probability > limit && goals < 8);
    return goals - 1;
}
// Placar plausível: força + mando de campo (média ~2,6 gols/jogo).
function managerSimulateFixture(state, fixture, overallOf, rand) {
    const diff = (overallOf(fixture.home) || 75) - (overallOf(fixture.away) || 75);
    let homeExpected = Math.max(0.25, Math.min(3.6, 1.45 * Math.exp(diff * 0.045)));
    let awayExpected = Math.max(0.25, Math.min(3.6, 1.15 * Math.exp(-diff * 0.045)));
    if (state && state.tactics &&
        (fixture.home === state.myTeamId || fixture.away === state.myTeamId)) {
        const m = (state.tactics.mentality || 2) - 2;
        if (fixture.home === state.myTeamId) {
            homeExpected *= 1 + 0.07 * m; awayExpected *= 1 + 0.05 * m;
        } else {
            awayExpected *= 1 + 0.07 * m; homeExpected *= 1 + 0.05 * m;
        }
    }
    fixture.hg = managerPoisson(homeExpected, rand);
    fixture.ag = managerPoisson(awayExpected, rand);
    fixture.played = true;
    return fixture;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        MANAGER_FORMATIONS, MANAGER_DIVISIONS, MANAGER_CLUB_STATE,
        managerBuildRounds, managerBuildEstadualRounds,
        managerStandingsFromRounds, managerMakeTie, managerTieAggregate,
        managerTieWinnerByAggregate, managerNextPhaseTies,
        managerBuildCalendar, managerPromotionRelegation,
        managerSimulateFixture
    };
}

// ------------------------------------------------------
// TEMPORADA (montagem usando os dados do jogo)
// ------------------------------------------------------
function managerAllBrIds() {
    return BR_TEAM_IDS.concat(BR_SERIE_B_IDS, BR_SERIE_C_IDS, BR_SERIE_D_IDS);
}
function managerTeamName(id) {
    return (typeof teamsData !== 'undefined' && teamsData[id]) ? teamsData[id].name : id;
}
function managerTeamOverall(id) {
    return (typeof teamsData !== 'undefined' && teamsData[id] && teamsData[id].overall) || 75;
}
function managerMyDivision(state) {
    return MANAGER_DIVISIONS.find(d => state.divisions[d].indexOf(state.myTeamId) !== -1) || 'A';
}
function managerTopByOverall(ids, count) {
    return ids.slice()
        .sort((a, b) => managerTeamOverall(b) - managerTeamOverall(a))
        .slice(0, count);
}

// Estadual: clubes do estado do seu time (8 mais fortes do banco A–D,
// sempre incluindo o seu). Estado com poucos clubes no banco: completa
// com os maiores clubes do país como "convidados" (marcado no estado).
function managerEstadualTeams(myTeamId) {
    const uf = MANAGER_CLUB_STATE[myTeamId] || 'SP';
    const all = managerAllBrIds();
    const fromState = all.filter(id => MANAGER_CLUB_STATE[id] === uf)
        .sort((a, b) => managerTeamOverall(b) - managerTeamOverall(a));
    let teams = fromState.slice(0, 8);
    if (teams.indexOf(myTeamId) === -1) teams[teams.length - 1] = myTeamId;
    let guests = [];
    if (teams.length < 8) {
        // Convidados de fora do estado, sem trazer gigante da Série A para
        // "ganhar" o estadual dos outros: maiores clubes de B/C/D.
        const pool = all.filter(id => teams.indexOf(id) === -1 &&
            BR_TEAM_IDS.indexOf(id) === -1);
        guests = managerTopByOverall(pool, 8 - teams.length);
        teams = teams.concat(guests);
    }
    return { uf, name: MANAGER_STATE_CHAMPIONSHIP[uf] || 'ESTADUAL', teams, guests };
}

// Copa do Brasil: chave de 64 com os clubes mais fortes das Séries A–D
// (seu time sempre entra, mesmo se for dos mais fracos do banco).
function managerCopaFirstPhase(myTeamId) {
    let seeds = managerTopByOverall(managerAllBrIds(), 64);
    if (seeds.indexOf(myTeamId) === -1) seeds[63] = myTeamId;
    const seedPairs = [
        [1, 64], [32, 33], [16, 49], [17, 48], [8, 57], [25, 40], [9, 56], [24, 41],
        [4, 61], [29, 36], [13, 52], [20, 45], [5, 60], [28, 37], [12, 53], [21, 44],
        [2, 63], [31, 34], [15, 50], [18, 47], [7, 58], [26, 39], [10, 55], [23, 42],
        [3, 62], [30, 35], [14, 51], [19, 46], [6, 59], [27, 38], [11, 54], [22, 43]
    ];
    return seedPairs.map(([a, b]) => managerMakeTie(seeds[a - 1], seeds[b - 1]));
}

// Libertadores desde as oitavas: 4 brasileiros x 4 argentinos cruzando,
// mais os 8 sul-americanos entre si.
function managerLibertadoresFirstPhase(brQualified) {
    const arg = managerTopByOverall(ARG_TEAM_IDS, 4);
    const sa = managerTopByOverall(SA_TEAM_IDS, 8);
    const br = brQualified.slice(0, 4);
    return [
        managerMakeTie(br[0], arg[3]),
        managerMakeTie(sa[3], sa[4]),
        managerMakeTie(br[3], arg[0]),
        managerMakeTie(sa[0], sa[7]),
        managerMakeTie(br[1], arg[2]),
        managerMakeTie(sa[2], sa[5]),
        managerMakeTie(br[2], arg[1]),
        managerMakeTie(sa[1], sa[6])
    ];
}

function managerCreateSeason(opts) {
    const divisions = opts.divisions;
    const estadualInfo = managerEstadualTeams(opts.myTeamId);
    const allClubs = managerAllBrIds().concat(ARG_TEAM_IDS, SA_TEAM_IDS,
        (typeof OUTRAS_TEAM_IDS !== 'undefined' ? OUTRAS_TEAM_IDS : [MANAGER_MUNDIAL_OPPONENT_ID]));
    const styles = managerShuffle(TACTIC_STYLE_KEYS);
    const teamStyles = {};
    allClubs.forEach((id, i) => { teamStyles[id] = styles[i % styles.length]; });
    const leagues = {};
    MANAGER_DIVISIONS.forEach(d => {
        leagues[d] = { rounds: managerBuildRounds(divisions[d]) };
    });
    return {
        version: 2,
        myTeamId: opts.myTeamId,
        season: opts.season || 1,
        formation: opts.formation || '4-4-2',
        tactics: opts.tactics || null,
        lineup: opts.lineup || null,
        lineupFormation: opts.lineupFormation || null,
        divisions,
        leagues,
        estadual: {
            uf: estadualInfo.uf, name: estadualInfo.name,
            teams: estadualInfo.teams, guests: estadualInfo.guests,
            rounds: managerBuildEstadualRounds(estadualInfo.teams),
            champion: null
        },
        copa: { phases: [managerCopaFirstPhase(opts.myTeamId)], champion: null },
        libertadores: {
            phases: [managerLibertadoresFirstPhase(opts.libertadoresQualified)],
            qualified: opts.libertadoresQualified.slice(),
            champion: null
        },
        // Mundial: último jogo do ano, campeão da Libertadores x Barcelona.
        // O mandante só é definido quando sai o campeão da Libertadores.
        mundial: {
            fixture: { home: null, away: MANAGER_MUNDIAL_OPPONENT_ID, played: false, hg: 0, ag: 0 },
            pen: null, champion: null
        },
        lastPlayMode: opts.lastPlayMode || 'ASSISTIR',
        teamStyles,
        calendar: managerBuildCalendar(estadualInfo.teams.length - 1),
        calendarIndex: 0,
        lastEvent: null,
        finished: false,
        summary: null,
        history: opts.history || []
    };
}
function managerInitialDivisions() {
    return {
        A: BR_TEAM_IDS.slice(), B: BR_SERIE_B_IDS.slice(),
        C: BR_SERIE_C_IDS.slice(), D: BR_SERIE_D_IDS.slice()
    };
}
function managerIsValidState(state) {
    if (!state || state.version !== 2 || !state.divisions || !state.leagues ||
        !state.estadual || !state.copa || !state.libertadores ||
        !Array.isArray(state.calendar)) return false;
    const all = managerAllBrIds();
    if (all.indexOf(state.myTeamId) === -1) return false;
    return MANAGER_DIVISIONS.every(d =>
        Array.isArray(state.divisions[d]) && state.divisions[d].length === 20 &&
        state.leagues[d] && Array.isArray(state.leagues[d].rounds) &&
        state.leagues[d].rounds.length === 38);
}

// ------------------------------------------------------
// CALENDÁRIO: próximo compromisso e avanço
// ------------------------------------------------------
function managerNextEvent(state) {
    return state.calendar[state.calendarIndex] || null;
}
// Garante o Mundial no estado (inclusive em carreiras salvas antes dele
// existir) e define o mandante assim que sai o campeão da Libertadores.
function managerEnsureMundial(state) {
    if (!state) return state;
    if (!state.mundial || !state.mundial.fixture) {
        state.mundial = {
            fixture: { home: null, away: MANAGER_MUNDIAL_OPPONENT_ID, played: false, hg: 0, ag: 0 },
            pen: null, champion: null
        };
    }
    if (!state.finished && !state.calendar.some(e => e.type === 'MUNDIAL')) {
        state.calendar.push({ type: 'MUNDIAL' });
    }
    if (!state.mundial.fixture.home && state.libertadores && state.libertadores.champion) {
        state.mundial.fixture.home = state.libertadores.champion;
    }
    return state;
}
function managerKnockoutOf(state, type) {
    return type === 'COPA' ? state.copa : state.libertadores;
}
function managerEventLabel(state, event) {
    if (!event) return 'FIM DE TEMPORADA';
    if (event.type === 'ESTADUAL') {
        return `ESTADUAL · ${state.estadual.name} — RODADA ${event.round}/${state.estadual.rounds.length}`;
    }
    if (event.type === 'LIGA') {
        return `BRASILEIRÃO SÉRIE ${managerMyDivision(state)} — RODADA ${event.round}/38`;
    }
    if (event.type === 'MUNDIAL') return 'MUNDIAL — FINAL (JOGO ÚNICO)';
    const phases = event.type === 'COPA' ? MANAGER_COPA_PHASES : MANAGER_LIB_PHASES;
    const comp = event.type === 'COPA' ? 'COPA DO BRASIL' : 'LIBERTADORES';
    return `${comp} — ${phases[event.phase]} · JOGO DE ${event.leg === 1 ? 'IDA' : 'VOLTA'}`;
}
// O seu confronto/jogo neste compromisso (null = você não está nessa fase).
function managerEventMyFixture(state, event) {
    if (!event) return null;
    if (event.type === 'ESTADUAL') {
        return state.estadual.rounds[event.round - 1].find(f =>
            f.home === state.myTeamId || f.away === state.myTeamId) || null;
    }
    if (event.type === 'LIGA') {
        const div = managerMyDivision(state);
        return state.leagues[div].rounds[event.round - 1].find(f =>
            f.home === state.myTeamId || f.away === state.myTeamId) || null;
    }
    if (event.type === 'MUNDIAL') {
        managerEnsureMundial(state);
        return state.mundial.fixture.home === state.myTeamId
            ? state.mundial.fixture : null;
    }
    const knockout = managerKnockoutOf(state, event.type);
    const ties = knockout.phases[event.phase] || [];
    const tie = ties.find(t => t.a === state.myTeamId || t.b === state.myTeamId);
    return tie ? tie['leg' + event.leg] : null;
}
function managerEventMyTie(state, event) {
    if (!event || (event.type !== 'COPA' && event.type !== 'LIBERTADORES')) return null;
    const ties = managerKnockoutOf(state, event.type).phases[event.phase] || [];
    return ties.find(t => t.a === state.myTeamId || t.b === state.myTeamId) || null;
}

// Resolve um confronto após a volta: agregado; empate = pênaltis (sem gol fora).
function managerResolveTie(tie, penResult) {
    const winner = managerTieWinnerByAggregate(tie);
    if (winner) { tie.winner = winner; return tie; }
    if (penResult) {
        tie.pen = penResult;
        tie.winner = penResult.winner;
        return tie;
    }
    // Simulação: disputa de pênaltis ponderada pela força (resolvePenalties
    // do tournaments.js quando disponível).
    let pen;
    if (typeof resolvePenalties === 'function') {
        const r = resolvePenalties({ home: tie.a, away: tie.b });
        pen = { a: r.h, b: r.a, winner: r.h > r.a ? tie.a : tie.b };
    } else {
        const aWins = Math.random() < 0.5;
        pen = { a: aWins ? 4 : 3, b: aWins ? 3 : 4, winner: aWins ? tie.a : tie.b };
    }
    tie.pen = pen;
    tie.winner = pen.winner;
    return tie;
}

// Simula tudo o que falta do compromisso (menos o seu jogo, se já jogado)
// e avança o calendário. `myPenResult` vem da disputa jogável/assistida.
function managerCompleteEvent(state, myPenResult) {
    managerEnsureMundial(state);
    const event = managerNextEvent(state);
    if (!event) return state;
    const sim = f => { if (!f.played) managerSimulateFixture(state, f, managerTeamOverall); };
    let shownFixtures = [];

    if (event.type === 'ESTADUAL') {
        const fixtures = state.estadual.rounds[event.round - 1];
        fixtures.forEach(sim);
        shownFixtures = fixtures;
        if (event.round === state.estadual.rounds.length) {
            state.estadual.champion = managerStandingsFromRounds(
                state.estadual.rounds, state.estadual.teams, managerTeamName)[0].id;
        }
    } else if (event.type === 'LIGA') {
        MANAGER_DIVISIONS.forEach(d => {
            state.leagues[d].rounds[event.round - 1].forEach(sim);
        });
        shownFixtures = state.leagues[managerMyDivision(state)].rounds[event.round - 1];
    } else if (event.type === 'MUNDIAL') {
        // Jogo único: campeão da Libertadores x Barcelona. Empate = pênaltis
        // (sem prorrogação), como nos mata-matas.
        const fixture = state.mundial.fixture;
        if (!fixture.home) {
            fixture.home = state.libertadores.champion ||
                (state.libertadores.qualified || [])[0] || state.myTeamId;
        }
        sim(fixture);
        if (fixture.hg === fixture.ag && !state.mundial.champion) {
            if (myPenResult) {
                state.mundial.pen = myPenResult;
            } else if (typeof resolvePenalties === 'function') {
                const r = resolvePenalties({ home: fixture.home, away: fixture.away });
                state.mundial.pen = {
                    a: r.h, b: r.a,
                    winner: r.h > r.a ? fixture.home : fixture.away
                };
            } else {
                const homeWins = Math.random() < 0.5;
                state.mundial.pen = {
                    a: homeWins ? 4 : 3, b: homeWins ? 3 : 4,
                    winner: homeWins ? fixture.home : fixture.away
                };
            }
            state.mundial.champion = state.mundial.pen.winner;
        } else if (!state.mundial.champion) {
            state.mundial.champion = fixture.hg > fixture.ag
                ? fixture.home : fixture.away;
        }
        shownFixtures = [fixture];
    } else {
        const knockout = managerKnockoutOf(state, event.type);
        const ties = knockout.phases[event.phase] || [];
        ties.forEach(tie => {
            const leg = tie['leg' + event.leg];
            sim(leg);
            if (event.leg === 2 && !tie.winner) {
                const isMine = tie.a === state.myTeamId || tie.b === state.myTeamId;
                managerResolveTie(tie, isMine ? myPenResult : null);
            }
        });
        shownFixtures = ties.map(t => t['leg' + event.leg]);
        if (event.leg === 2) {
            if (ties.length === 1) {
                knockout.champion = ties[0].winner;
                managerEnsureMundial(state); // define o mandante do Mundial
            }
            else if (!knockout.phases[event.phase + 1]) {
                knockout.phases[event.phase + 1] = managerNextPhaseTies(ties);
            }
        }
    }

    state.lastEvent = {
        label: managerEventLabel(state, event),
        fixtures: shownFixtures.map(f => ({
            home: f.home, away: f.away, hg: f.hg, ag: f.ag
        }))
    };
    state.calendarIndex++;
    managerSkipEventsWithoutMe(state);
    if (state.calendarIndex >= state.calendar.length) managerFinishSeason(state);
    return state;
}
// Fases de mata-mata em que você não está (eliminado ou não classificado)
// simulam sozinhas conforme o calendário anda; a chave fica no hub.
function managerSkipEventsWithoutMe(state) {
    let event = managerNextEvent(state);
    while (event && (event.type === 'COPA' || event.type === 'LIBERTADORES' ||
        event.type === 'MUNDIAL') && !managerEventMyFixture(state, event)) {
        const before = state.calendarIndex;
        managerCompleteEvent(state, null);
        if (state.calendarIndex === before) break;
        event = managerNextEvent(state);
    }
}
function managerDivisionTables(state) {
    const tables = {};
    MANAGER_DIVISIONS.forEach(d => {
        tables[d] = managerStandingsFromRounds(
            state.leagues[d].rounds, state.divisions[d], managerTeamName);
    });
    return tables;
}
// Temporada 1 = 2025, Temporada 2 = 2026, e assim por diante.
function managerSeasonYear(season) { return 2024 + season; }
// Garante o histórico de campeões (carreiras salvas antes dele existir
// começam vazias; se a temporada já terminou, registra a partir do resumo).
function managerEnsureHistory(state) {
    if (!state) return state;
    if (!Array.isArray(state.history)) state.history = [];
    if (state.finished && state.summary &&
        !state.history.some(h => h.season === state.season)) {
        managerRecordHistory(state);
    }
    return state;
}
// Guarda os campeões da temporada encerrada: estadual, Séries A/B/C/D,
// Copa do Brasil, Libertadores e Mundial, mais a sua campanha na liga.
function managerRecordHistory(state) {
    if (!Array.isArray(state.history)) state.history = [];
    const sum = state.summary;
    if (!sum || state.history.some(h => h.season === state.season)) return state;
    state.history.push({
        season: state.season,
        year: managerSeasonYear(state.season),
        estadualName: state.estadual.name,
        estadual: sum.estadualChampion,
        serieA: sum.leagueChampions.A,
        serieB: sum.leagueChampions.B,
        serieC: sum.leagueChampions.C,
        serieD: sum.leagueChampions.D,
        copa: sum.copaChampion,
        libertadores: sum.libertadoresChampion,
        mundial: sum.mundialChampion,
        myTeamId: state.myTeamId,
        myDivision: sum.myDivision,
        myPosition: sum.myPosition,
        myPoints: sum.myPoints
    });
    return state;
}
function managerFinishSeason(state) {
    state.finished = true;
    const tables = managerDivisionTables(state);
    const { next, movements } = managerPromotionRelegation(state.divisions, tables);
    const myDiv = managerMyDivision(state);
    const myPos = tables[myDiv].findIndex(r => r.id === state.myTeamId) + 1;
    state.summary = {
        estadualChampion: state.estadual.champion,
        copaChampion: state.copa.champion,
        libertadoresChampion: state.libertadores.champion,
        mundialChampion: state.mundial ? state.mundial.champion : null,
        mundialFixture: state.mundial ? {
            home: state.mundial.fixture.home, away: state.mundial.fixture.away,
            hg: state.mundial.fixture.hg, ag: state.mundial.fixture.ag,
            pen: state.mundial.pen
        } : null,
        leagueChampions: {
            A: tables.A[0].id, B: tables.B[0].id,
            C: tables.C[0].id, D: tables.D[0].id
        },
        myDivision: myDiv,
        myPosition: myPos,
        myPoints: tables[myDiv][myPos - 1].pts,
        movements,
        nextDivisions: next,
        libertadoresQualified: tables.A.slice(0, 4).map(r => r.id)
    };
    managerRecordHistory(state);
    return state;
}
// Gancho lido pelo fim de partida (replay-penalties.js): na volta de um
// mata-mata, agregado empatado = pênaltis (sem gol fora de casa).
function managerNeedsPenalties(scoreMine, scoreOpp) {
    // Mundial: jogo único, empate no tempo normal = pênaltis (sem prorrogação).
    if (managerPlayingMundial) return scoreMine === scoreOpp;
    if (!managerPlayingTie || !managerState) return false;
    const tie = managerPlayingTie;
    const mine = managerState.myTeamId;
    const opp = tie.a === mine ? tie.b : tie.a;
    const leg1Mine = tie.leg1.home === mine ? tie.leg1.hg : tie.leg1.ag;
    const leg1Opp = tie.leg1.home === opp ? tie.leg1.hg : tie.leg1.ag;
    return leg1Mine + scoreMine === leg1Opp + scoreOpp;
}

// ------------------------------------------------------
// INTERFACE
// ------------------------------------------------------
function managerCrestHTML(id) {
    const t = teamsData[id] || {};
    return `<span class="crest" style="background:${t.shirt || '#444'};box-shadow:inset 0 0 0 3px ${t.trim || '#fff'};"></span>`;
}
function managerSave() {
    try { localStorage.setItem(MANAGER_STORE_KEY, JSON.stringify(managerState)); } catch (e) {}
}
function managerLoad() {
    try {
        const raw = localStorage.getItem(MANAGER_STORE_KEY);
        if (!raw) return null;
        const state = JSON.parse(raw);
        return managerIsValidState(state) ? state : null;
    } catch (e) { return null; }
}
function managerClearSave() {
    try { localStorage.removeItem(MANAGER_STORE_KEY); } catch (e) {}
}
function managerContentEl() { return document.getElementById('manager-content'); }
function managerShowScreen() {
    ['main-menu', 'mode-selection', 'championship-list', 'tournament-hub'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });
    document.getElementById('manager-screen').style.display = 'flex';
}
function managerBackToMenu() {
    document.getElementById('manager-screen').style.display = 'none';
    document.getElementById('main-menu').style.display = 'flex';
    matchState = 'MENU';
    if (typeof playMenuMusic === 'function') playMenuMusic();
}
function openManager() {
    tournamentPendingCallback = null;
    managerMatchOpponentTactics = null;
    managerPlayingTie = null;
    managerPlayingMundial = false;
    managerState = managerLoad();
    if (managerState) managerEnsureMundial(managerState);
    managerShowScreen();
    if (typeof playBrasileiraoMusic === 'function') playBrasileiraoMusic();
    if (managerState) {
        if (!managerState.finished) managerSkipEventsWithoutMe(managerState);
        managerSave();
        renderManagerHub();
    } else {
        renderManagerTeamPicker();
    }
}
function managerStartCareer(myTeamId) {
    managerState = managerCreateSeason({
        myTeamId,
        season: 1,
        divisions: managerInitialDivisions(),
        libertadoresQualified: managerTopByOverall(BR_TEAM_IDS, 4),
        tactics: cloneTactics(userTactics)
    });
    managerHubTab = managerMyDivision(managerState);
    managerSave();
    renderManagerHub();
}

// ---------- Escolha do time (qualquer divisão) ----------
function renderManagerTeamPicker() {
    const el = managerContentEl();
    const divisionIds = {
        A: BR_TEAM_IDS, B: BR_SERIE_B_IDS, C: BR_SERIE_C_IDS, D: BR_SERIE_D_IDS
    }[managerPickerDivision];
    let html = `<h2 class="menu-title manager-title">MODO DIRIGENTE<br>
        <span class="subtitle">MANAGER · ESCOLHA SEU CLUBE</span></h2>
        <p class="manager-note">Você comanda o clube: escala, monta a tática e dirige da área
        técnica. Temporada completa: <b>Estadual</b>, <b>Brasileirão</b> da sua divisão,
        <b>Copa do Brasil</b> e <b>Libertadores</b> intercaladas — e, no fim do ano,
        o <b>Mundial</b>: campeão da Libertadores contra o <b>Barcelona</b>.
        Em cada jogo você escolhe: jogar controlando o time, assistir da área
        técnica ou simular o resultado.</p>
        <div class="manager-tabs">` +
        MANAGER_DIVISIONS.map(d =>
            `<button class="manager-tab-btn${d === managerPickerDivision ? ' active' : ''}"
                data-division="${d}">SÉRIE ${d}</button>`).join('') +
        `</div><div class="manager-team-grid">` +
        divisionIds.slice()
            .sort((a, b) => managerTeamOverall(b) - managerTeamOverall(a))
            .map(id => `<button class="manager-team-btn" data-team="${id}">
                ${managerCrestHTML(id)}
                <span class="manager-team-btn-name">${managerTeamName(id)}</span>
                <span class="team-ovr">${managerTeamOverall(id)}</span>
            </button>`).join('') +
        `</div>
        <div class="manager-actions">
            <button id="btn-manager-picker-back" class="menu-btn menu-btn-alt">VOLTAR AO MENU</button>
        </div>`;
    el.innerHTML = html;
    el.scrollTop = 0;
    el.querySelectorAll('.manager-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            managerPickerDivision = btn.getAttribute('data-division');
            renderManagerTeamPicker();
        });
    });
    el.querySelectorAll('.manager-team-btn').forEach(btn => {
        btn.addEventListener('click', () =>
            managerStartCareer(btn.getAttribute('data-team')));
    });
    document.getElementById('btn-manager-picker-back')
        .addEventListener('click', managerBackToMenu);
}

// ---------- Hub ----------
function managerFixtureRowHTML(f) {
    const mine = f.home === managerState.myTeamId || f.away === managerState.myTeamId;
    const score = f.played
        ? `<span class="wc-score">${f.hg} - ${f.ag}</span>`
        : `<span class="wc-score manager-vs">x</span>`;
    return `<div class="wc-match-row${mine ? ' wc-my-match' : ''}">
        <span class="wc-team-name">${managerCrestHTML(f.home)} ${managerTeamName(f.home)}</span>
        ${score}
        <span class="wc-team-name wc-team-away">${managerTeamName(f.away)} ${managerCrestHTML(f.away)}</span>
    </div>`;
}
function managerTableHTML(standings, zoneKind) {
    let html = `<div class="br-table-wrap"><table class="br-standings manager-standings">
        <thead><tr><th>#</th><th></th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th></tr></thead><tbody>`;
    standings.forEach((row, i) => {
        const classes = [];
        if (zoneKind === 'A') {
            if (i < 6) classes.push('br-libertadores');
            else if (i < 12) classes.push('manager-sulamericana');
            else if (i >= 16) classes.push('br-relegation');
        } else if (zoneKind === 'B' || zoneKind === 'C') {
            if (i < 4) classes.push('br-libertadores');
            else if (i >= 16) classes.push('br-relegation');
        } else if (zoneKind === 'D') {
            if (i < 4) classes.push('br-libertadores');
        }
        if (row.id === managerState.myTeamId) classes.push('manager-my-row');
        html += `<tr${classes.length ? ` class="${classes.join(' ')}"` : ''}>
            <td>${i + 1}</td>
            <td class="wc-tname">${managerCrestHTML(row.id)} ${managerTeamName(row.id)}</td>
            <td><b>${row.pts}</b></td><td>${row.pj}</td><td>${row.w}</td><td>${row.d}</td>
            <td>${row.l}</td><td>${row.gf}</td><td>${row.ga}</td><td>${row.gf - row.ga}</td></tr>`;
    });
    html += `</tbody></table></div>`;
    if (zoneKind === 'A') {
        html += `<p class="manager-legend">
            <span class="manager-zone-dot manager-zone-lib"></span> Libertadores (G6) ·
            <span class="manager-zone-dot manager-zone-sul"></span> Sul-Americana ·
            <span class="manager-zone-dot manager-zone-z4"></span> Rebaixamento (Z4)</p>`;
    } else if (zoneKind === 'B' || zoneKind === 'C' || zoneKind === 'D') {
        html += `<p class="manager-legend">
            <span class="manager-zone-dot manager-zone-lib"></span> Acesso (4 primeiros)` +
            (zoneKind !== 'D'
                ? ` · <span class="manager-zone-dot manager-zone-z4"></span> Rebaixamento (Z4)`
                : '') + `</p>`;
    }
    return html;
}
function managerBracketHTML(knockout, phaseNames) {
    let html = `<p class="manager-note">Ida e volta, vale o somatório (agregado).
        <b>Sem regra do gol fora de casa</b> — empatou no agregado, vai direto pros pênaltis.</p>`;
    knockout.phases.forEach((ties, phaseIndex) => {
        html += `<h3 class="manager-section">${phaseNames[phaseIndex]}</h3>
            <div class="manager-bracket">`;
        ties.forEach(tie => {
            const mine = tie.a === managerState.myTeamId || tie.b === managerState.myTeamId;
            const agg = managerTieAggregate(tie);
            const legText = leg => leg.played ? `${leg.hg}-${leg.ag}` : 'x';
            const winnerMark = id => tie.winner === id ? ' manager-tie-winner' : '';
            html += `<div class="manager-tie${mine ? ' manager-tie-mine' : ''}">
                <div class="manager-tie-teams">
                    <span class="${winnerMark(tie.a)}">${managerCrestHTML(tie.a)} ${managerTeamName(tie.a)}</span>
                    <span class="manager-tie-agg">${tie.leg1.played || tie.leg2.played ? agg.a + ' - ' + agg.b : 'x'}</span>
                    <span class="${winnerMark(tie.b)}">${managerTeamName(tie.b)} ${managerCrestHTML(tie.b)}</span>
                </div>
                <div class="manager-tie-legs">ida ${legText(tie.leg1)} · volta ${legText(tie.leg2)}` +
                (tie.pen ? ` · pênaltis ${tie.pen.a}-${tie.pen.b}` : '') +
                `</div></div>`;
        });
        html += `</div>`;
    });
    if (knockout.champion) {
        html += `<p class="manager-note">🏆 Campeão: <b>${managerTeamName(knockout.champion)}</b></p>`;
    }
    return html;
}
const MANAGER_HUB_TABS = [
    { key: 'INICIO', label: 'INÍCIO' },
    { key: 'CALENDARIO', label: 'CALENDÁRIO' },
    { key: 'JOGOS', label: 'JOGOS' },
    { key: 'TABELA', label: 'TABELA' },
    { key: 'COPAS', label: 'COPAS' },
    { key: 'HISTORICO', label: 'HISTÓRICO' },
    { key: 'ESCALACAO', label: 'ESCALAÇÃO' }
];
function managerUserAliveIn(knockout) {
    const mine = managerState.myTeamId;
    for (const ties of knockout.phases) {
        const tie = ties.find(t => t.a === mine || t.b === mine);
        if (tie) {
            if (!tie.winner) return true;
            if (tie.winner !== mine) return false;
        }
    }
    return true;
}
function managerCalendarHTML() {
    const state = managerState;
    let html = `<h3 class="manager-section">CALENDÁRIO DA TEMPORADA</h3>
        <p class="manager-note">Estadual primeiro; depois o Brasileirão com
        Copa do Brasil e Libertadores intercaladas entre as rodadas.
        O último compromisso do ano é o Mundial contra o Barcelona.</p>
        <div class="manager-calendar">`;
    state.calendar.forEach((event, index) => {
        const fixture = managerEventMyFixture(state, event);
        const isNext = index === state.calendarIndex && !state.finished;
        const done = index < state.calendarIndex;
        let detail;
        if (fixture) {
            const opp = fixture.home === state.myTeamId ? fixture.away : fixture.home;
            const mando = fixture.home === state.myTeamId ? 'em casa' : 'fora';
            detail = fixture.played
                ? `${managerTeamName(fixture.home)} <b>${fixture.hg} - ${fixture.ag}</b> ${managerTeamName(fixture.away)}`
                : `x ${managerTeamName(opp)} (${mando})`;
        } else if (event.type === 'MUNDIAL') {
            managerEnsureMundial(state);
            const f = state.mundial.fixture;
            detail = f.played
                ? `${managerTeamName(f.home)} <b>${f.hg} - ${f.ag}</b> ${managerTeamName(f.away)}` +
                    (state.mundial.pen
                        ? ` (pênaltis ${state.mundial.pen.a}-${state.mundial.pen.b})` : '')
                : f.home
                    ? `${managerTeamName(f.home)} x ${managerTeamName(f.away)}`
                    : `campeão da Libertadores x ${managerTeamName(f.away)} (a definir)`;
        } else if (event.type === 'COPA' || event.type === 'LIBERTADORES') {
            const knockout = managerKnockoutOf(state, event.type);
            detail = managerUserAliveIn(knockout)
                ? 'adversário a definir'
                : 'seu time não está nesta fase';
        } else {
            detail = '—';
        }
        html += `<div class="manager-cal-row${isNext ? ' manager-cal-next' : ''}${done ? ' manager-cal-done' : ''}">
            <span class="manager-cal-label">${isNext ? '▶ ' : ''}${managerEventLabel(state, event)}</span>
            <span class="manager-cal-detail">${detail}</span>
        </div>`;
    });
    html += `</div>`;
    return html;
}
function managerCurrentGamesHTML() {
    const state = managerState;
    const event = managerNextEvent(state);
    if (state.finished || !event) {
        return `<h3 class="manager-section">JOGOS</h3>
            <p class="manager-note">Temporada encerrada. Veja o resumo no Início.</p>`;
    }
    let fixtures = [];
    let note = '';
    if (event.type === 'ESTADUAL') {
        fixtures = state.estadual.rounds[event.round - 1];
    } else if (event.type === 'LIGA') {
        fixtures = state.leagues[managerMyDivision(state)].rounds[event.round - 1];
        note = 'As outras divisões jogam a mesma rodada e simulam junto; ' +
            'as tabelas delas estão na aba Tabela.';
    } else if (event.type === 'MUNDIAL') {
        managerEnsureMundial(state);
        fixtures = state.mundial.fixture.home ? [state.mundial.fixture] : [];
        note = 'Jogo único no fim do ano: campeão da Libertadores contra o ' +
            'Barcelona. Empate no tempo normal = pênaltis, sem prorrogação.' +
            (fixtures.length ? '' : ' Adversário a definir (sai o campeão da Libertadores).');
    } else {
        const ties = managerKnockoutOf(state, event.type).phases[event.phase] || [];
        fixtures = ties.map(t => t['leg' + event.leg]);
        note = 'Ida e volta, vale o agregado. Sem gol fora de casa: ' +
            'empatou no somatório, pênaltis.';
    }
    return `<h3 class="manager-section">${managerEventLabel(state, event)}</h3>` +
        (note ? `<p class="manager-note">${note}</p>` : '') +
        `<div class="wc-fixtures-list">` +
        fixtures.map(managerFixtureRowHTML).join('') + `</div>`;
}
// Seus jogos já disputados nesta temporada, em ordem de calendário
// (estadual, liga e copas intercaladas, Mundial por último). Cada item:
// { label, home, away, hg, ag, letter, penNote } — letter é V/E/D do seu
// ponto de vista, pelo placar do tempo normal.
function managerMyResults(state) {
    const results = [];
    const upto = state.finished ? state.calendar.length : state.calendarIndex;
    for (let i = 0; i < upto; i++) {
        const event = state.calendar[i];
        const fixture = managerEventMyFixture(state, event);
        if (!fixture || !fixture.played) continue;
        const mine = state.myTeamId;
        const myGoals = fixture.home === mine ? fixture.hg : fixture.ag;
        const oppGoals = fixture.home === mine ? fixture.ag : fixture.hg;
        let penNote = '';
        if (event.type === 'MUNDIAL' && state.mundial && state.mundial.pen) {
            const p = state.mundial.pen;
            penNote = ` (pênaltis ${p.a}-${p.b})`;
        } else if ((event.type === 'COPA' || event.type === 'LIBERTADORES') &&
            event.leg === 2) {
            const tie = managerEventMyTie(state, event);
            if (tie && tie.pen) penNote = ` (pênaltis ${tie.pen.a}-${tie.pen.b})`;
        }
        results.push({
            label: managerEventLabel(state, event),
            home: fixture.home, away: fixture.away,
            hg: fixture.hg, ag: fixture.ag, penNote,
            letter: myGoals > oppGoals ? 'V' : myGoals < oppGoals ? 'D' : 'E'
        });
    }
    return results;
}
// Cartão da tela principal: resultado do seu último jogo e, embaixo, o
// retrospecto dos últimos 10 jogos (V/E/D da esquerda pra direita, do mais
// antigo pro mais recente; espaços vazios enquanto não fecha 10).
function managerLastResultHTML(state) {
    const results = managerMyResults(state);
    const last = results[results.length - 1];
    const last10 = results.slice(-10);
    const badges = last10.map(r =>
        `<span class="manager-form-badge manager-form-${r.letter.toLowerCase()}"` +
        ` title="${managerTeamName(r.home)} ${r.hg}-${r.ag} ${managerTeamName(r.away)}">${r.letter}</span>`
    ).join('') + '<span class="manager-form-badge manager-form-empty">·</span>'
        .repeat(Math.max(0, 10 - last10.length));
    const wins = last10.filter(r => r.letter === 'V').length;
    const draws = last10.filter(r => r.letter === 'E').length;
    const losses = last10.filter(r => r.letter === 'D').length;
    return `<div class="manager-card manager-last-card">
        <div class="manager-card-title">ÚLTIMO JOGO${last ? ' · ' + last.label : ''}</div>` +
        (last
            ? `<div class="manager-next-match">
                <span>${managerCrestHTML(last.home)} ${managerTeamName(last.home)}</span>
                <span class="manager-last-score">${last.hg} x ${last.ag}</span>
                <span>${managerTeamName(last.away)} ${managerCrestHTML(last.away)}</span>
               </div>${last.penNote ? `<p class="manager-note">${last.penNote.trim()}</p>` : ''}`
            : `<p class="manager-note">Você ainda não jogou nesta temporada.</p>`) +
        `<div class="manager-form-label">ÚLTIMOS 10 JOGOS</div>
        <div class="manager-form-row">${badges}</div>
        <p class="manager-note">${last10.length
            ? `${wins}V · ${draws}E · ${losses}D nos últimos ${last10.length} jogo${last10.length > 1 ? 's' : ''}`
            : 'O retrospecto aparece aqui depois do primeiro jogo.'}</p>
    </div>`;
}
// Faixa fixa no topo do hub (todas as abas): sua posição atual no
// campeonato do próximo jogo, sua posição no Brasileirão e o último
// resultado.
function managerPositionStripHTML(state) {
    const div = managerMyDivision(state);
    const leagueTable = managerStandingsFromRounds(
        state.leagues[div].rounds, state.divisions[div], managerTeamName);
    const leaguePos = leagueTable.findIndex(r => r.id === state.myTeamId) + 1;
    const leagueRow = leagueTable[leaguePos - 1];
    const parts = [];
    if (state.finished) {
        parts.push(`Temporada ${state.season} encerrada`);
    } else {
        const event = managerNextEvent(state);
        if (event && event.type === 'ESTADUAL') {
            const table = managerStandingsFromRounds(
                state.estadual.rounds, state.estadual.teams, managerTeamName);
            const pos = table.findIndex(r => r.id === state.myTeamId) + 1;
            const row = table[pos - 1];
            parts.push(`${state.estadual.name}: <b>${pos}º</b> · ${row.pts} pts (${row.pj} jogos)`);
        } else if (event && (event.type === 'COPA' || event.type === 'LIBERTADORES')) {
            const phases = event.type === 'COPA' ? MANAGER_COPA_PHASES : MANAGER_LIB_PHASES;
            const comp = event.type === 'COPA' ? 'Copa do Brasil' : 'Libertadores';
            parts.push(`${comp}: <b>${phases[event.phase]}</b>`);
        } else if (event && event.type === 'MUNDIAL') {
            parts.push('Mundial: <b>final</b>');
        }
    }
    parts.push(`Brasileirão Série ${div}: <b>${leaguePos}º</b> · ${leagueRow.pts} pts (${leagueRow.pj} jogos)`);
    const results = managerMyResults(state);
    const last = results[results.length - 1];
    if (last) {
        parts.push(`Último: ${managerTeamName(last.home)} <b>${last.hg} x ${last.ag}</b> ` +
            `${managerTeamName(last.away)} (${last.letter})`);
    }
    return `<div class="manager-position-strip">${parts.join(' &nbsp;·&nbsp; ')}</div>`;
}
// Aba HISTÓRICO: dentro dela, uma aba por competição. Clicando numa
// competição, aparece a lista de campeões de todas as edições, um embaixo
// do outro: 2025, 2026, 2027... (Temporada 1 = 2025).
const MANAGER_HISTORY_COMPETITIONS = [
    { key: 'ESTADUAL', label: 'ESTADUAL', field: 'estadual' },
    { key: 'SERIE_A', label: 'SÉRIE A', field: 'serieA' },
    { key: 'SERIE_B', label: 'SÉRIE B', field: 'serieB' },
    { key: 'SERIE_C', label: 'SÉRIE C', field: 'serieC' },
    { key: 'SERIE_D', label: 'SÉRIE D', field: 'serieD' },
    { key: 'COPA', label: 'COPA DO BRASIL', field: 'copa' },
    { key: 'LIBERTADORES', label: 'LIBERTADORES', field: 'libertadores' },
    { key: 'MUNDIAL', label: 'MUNDIAL', field: 'mundial' }
];
let managerHistoryCompetition = 'SERIE_A';
// Campeão da competição na temporada atual, se já tiver saído.
function managerCurrentChampion(state, key) {
    if (key === 'ESTADUAL') return state.estadual.champion;
    if (key === 'COPA') return state.copa.champion;
    if (key === 'LIBERTADORES') return state.libertadores.champion;
    if (key === 'MUNDIAL') return state.mundial ? state.mundial.champion : null;
    return null; // ligas só decidem no fim da temporada
}
function managerHistoryHTML() {
    const state = managerState;
    managerEnsureHistory(state);
    if (!MANAGER_HISTORY_COMPETITIONS.some(c => c.key === managerHistoryCompetition)) {
        managerHistoryCompetition = 'SERIE_A';
    }
    const comp = MANAGER_HISTORY_COMPETITIONS.find(
        c => c.key === managerHistoryCompetition);
    let html = `<h3 class="manager-section">HISTÓRICO DE CAMPEÕES</h3>
        <p class="manager-note">Escolha a competição: a lista mostra o campeão
        de cada edição, ano a ano.</p>
        <div class="manager-tabs">` +
        MANAGER_HISTORY_COMPETITIONS.map(c =>
            `<button class="manager-tab-btn${c.key === comp.key ? ' active' : ''}"
                data-history-comp="${c.key}">${c.label}</button>`).join('') +
        `</div>
        <div class="manager-card manager-history-card">
        <div class="manager-card-title">${comp.label} — CAMPEÕES</div>`;
    for (let season = 1; season <= state.season; season++) {
        const year = managerSeasonYear(season);
        const record = state.history.find(h => h.season === season);
        let champion;
        if (record) {
            const id = record[comp.field];
            champion = id
                ? `${managerCrestHTML(id)} <b>${managerTeamName(id)}</b>` +
                    (comp.key === 'ESTADUAL' && record.estadualName
                        ? ` <span class="manager-history-sub">(${record.estadualName})</span>` : '')
                : '—';
        } else if (season === state.season && !state.finished) {
            const id = managerCurrentChampion(state, comp.key);
            champion = id
                ? `${managerCrestHTML(id)} <b>${managerTeamName(id)}</b>`
                : '<span class="manager-history-sub">em andamento</span>';
        } else {
            champion = '<span class="manager-history-sub">sem registro</span>';
        }
        html += `<p class="manager-history-row"><span class="manager-history-year">${year}</span>` +
            `<span class="manager-history-champion">${champion}</span></p>`;
    }
    html += `</div>`;
    return html;
}
function managerInicioHTML() {
    const state = managerState;
    const div = managerMyDivision(state);
    const table = managerStandingsFromRounds(
        state.leagues[div].rounds, state.divisions[div], managerTeamName);
    const myPos = table.findIndex(r => r.id === state.myTeamId) + 1;
    const myRow = table[myPos - 1];
    let html = '';

    if (state.finished && state.summary) {
        const s = state.summary;
        const names = ids => ids.map(managerTeamName).join(', ');
        html += `<div class="manager-card manager-end-card">
            <div class="manager-end-title">FIM DA TEMPORADA ${state.season}</div>
            <p>🏆 Estadual (${state.estadual.name}): <b>${managerTeamName(s.estadualChampion)}</b></p>
            <p>🏆 Copa do Brasil: <b>${managerTeamName(s.copaChampion)}</b> ·
               Libertadores: <b>${managerTeamName(s.libertadoresChampion)}</b></p>
            <p>🏆 Mundial: <b>${s.mundialChampion ? managerTeamName(s.mundialChampion) : '—'}</b>` +
            (s.mundialFixture && s.mundialFixture.home
                ? ` (${managerTeamName(s.mundialFixture.home)} ${s.mundialFixture.hg}-${s.mundialFixture.ag} ${managerTeamName(s.mundialFixture.away)}` +
                    (s.mundialFixture.pen
                        ? `, pênaltis ${s.mundialFixture.pen.a}-${s.mundialFixture.pen.b}` : '') + `)`
                : '') + `</p>
            <p>🏆 Série A: <b>${managerTeamName(s.leagueChampions.A)}</b> ·
               B: <b>${managerTeamName(s.leagueChampions.B)}</b> ·
               C: <b>${managerTeamName(s.leagueChampions.C)}</b> ·
               D: <b>${managerTeamName(s.leagueChampions.D)}</b></p>
            <p>Seu ${managerTeamName(state.myTeamId)}: <b>${s.myPosition}º na Série ${s.myDivision}</b>
               com ${s.myPoints} pontos.</p>` +
            s.movements.map(m =>
                `<p>⬆ Sobem pra Série ${m.upper}: ${names(m.promoted)}<br>
                 ⬇ Caem pra Série ${m.lower}: ${names(m.relegated)}</p>`).join('') +
            `<p>Libertadores da próxima temporada (G4 da Série A): ${names(s.libertadoresQualified)}.</p>
        </div>` + managerLastResultHTML(state) + `
        <div class="manager-actions">
            <button id="btn-manager-new-season" class="menu-btn">▶ NOVA TEMPORADA</button>
            <button id="btn-manager-restart" class="menu-btn menu-btn-alt">TROCAR DE TIME</button>
            <button id="btn-manager-menu" class="menu-btn menu-btn-alt">MENU PRINCIPAL</button>
        </div>`;
        return html;
    }

    const event = managerNextEvent(state);
    const fixture = managerEventMyFixture(state, event);
    const oppId = fixture
        ? (fixture.home === state.myTeamId ? fixture.away : fixture.home) : null;
    const oppStyle = oppId && state.teamStyles ? state.teamStyles[oppId] : null;
    const tie = managerEventMyTie(state, event);
    let tieNote = '';
    if (event.type === 'MUNDIAL') {
        tieNote = ' Jogo único valendo o título mundial: empate no tempo normal = pênaltis, sem prorrogação.';
    }
    if (tie && event.leg === 2 && tie.leg1.played) {
        const agg = managerTieAggregate(tie);
        const mine = state.myTeamId;
        const myAgg = tie.a === mine ? agg.a : agg.b;
        const oppAgg = tie.a === mine ? agg.b : agg.a;
        tieNote = ` Ida: ${managerTeamName(tie.leg1.home)} ${tie.leg1.hg}-${tie.leg1.ag} ` +
            `${managerTeamName(tie.leg1.away)}. Agregado por enquanto: você ${myAgg} x ${oppAgg} adversário.` +
            ' Sem gol fora: empatou no somatório, pênaltis.';
    }
    html += `<div class="manager-card manager-next-card">
        <div class="manager-card-title">PRÓXIMO JOGO · ${managerEventLabel(state, event)}</div>
        <div class="manager-next-match">
            <span>${managerCrestHTML(fixture.home)} ${managerTeamName(fixture.home)}</span>
            <span class="manager-vs-big">x</span>
            <span>${managerTeamName(fixture.away)} ${managerCrestHTML(fixture.away)}</span>
        </div>
        <p class="manager-note">${fixture.home === state.myTeamId ? 'Jogo em casa.' : 'Jogo fora de casa.'}
            Adversário no estilo <b>${oppStyle ? TACTIC_STYLES[oppStyle].label : '—'}</b>.
            Seu time: <b>${state.formation}</b> · <b>${tacticSummary(state.tactics || userTactics)}</b>.${tieNote}</p>
        <p class="manager-note">Série ${div}: você está em <b>${myPos}º</b> com ${myRow.pts} pontos
            (${myRow.pj} jogos).</p>
    </div>
    ` + managerLastResultHTML(state) + managerPlayButtonsHTML() + `
    <div class="manager-actions">
        <button id="btn-manager-setup" class="menu-btn menu-btn-alt">📋 ESCALAÇÃO E TÁTICA</button>
    </div>`;

    const titles = [];
    if (state.estadual.champion) {
        titles.push(`Estadual ${state.estadual.name}: ${managerTeamName(state.estadual.champion)}`);
    }
    if (state.copa.champion) titles.push(`Copa do Brasil: ${managerTeamName(state.copa.champion)}`);
    if (state.libertadores.champion) {
        titles.push(`Libertadores: ${managerTeamName(state.libertadores.champion)}`);
    }
    if (state.mundial && state.mundial.champion) {
        titles.push(`Mundial: ${managerTeamName(state.mundial.champion)}`);
    }
    if (titles.length) {
        html += `<p class="manager-note">🏆 ${titles.join(' · ')}</p>`;
    }
    if (state.lastEvent) {
        html += `<h3 class="manager-section">ÚLTIMO COMPROMISSO · ${state.lastEvent.label}</h3>
            <div class="wc-fixtures-list">` +
            state.lastEvent.fixtures.map(f => managerFixtureRowHTML(
                Object.assign({ played: true }, f))).join('') + `</div>`;
    }
    html += `<div class="manager-actions manager-actions-foot">
        <button id="btn-manager-menu" class="menu-btn menu-btn-alt">MENU PRINCIPAL</button>
        <button id="btn-manager-restart" class="menu-btn menu-btn-alt">RECOMEÇAR CARREIRA</button>
    </div>`;
    return html;
}
function managerTabelaHTML() {
    const state = managerState;
    const div = (typeof managerTableDivision !== 'undefined' && managerTableDivision)
        ? managerTableDivision : managerMyDivision(state);
    const standings = managerStandingsFromRounds(
        state.leagues[div].rounds, state.divisions[div], managerTeamName);
    return `<div class="manager-tabs">` +
        MANAGER_DIVISIONS.map(d =>
            `<button class="manager-tab-btn${d === div ? ' active' : ''}"
                data-division="${d}">SÉRIE ${d}</button>`).join('') +
        `</div><h3 class="manager-section">BRASILEIRÃO SÉRIE ${div}</h3>` +
        managerTableHTML(standings, div) +
        `<h3 class="manager-section">ESTADUAL · ${state.estadual.name}</h3>` +
        (state.estadual.guests.length
            ? `<p class="manager-note">Seu estado tem poucos clubes no banco do jogo;
               completamos com convidados: ${state.estadual.guests.map(managerTeamName).join(', ')}.</p>`
            : '') +
        managerTableHTML(managerStandingsFromRounds(
            state.estadual.rounds, state.estadual.teams, managerTeamName), 'ESTADUAL') +
        (state.estadual.champion
            ? `<p class="manager-note">🏆 Campeão estadual: <b>${managerTeamName(state.estadual.champion)}</b></p>`
            : '');
}
function managerCopasHTML() {
    return `<h3 class="manager-section">COPA DO BRASIL</h3>` +
        managerBracketHTML(managerState.copa, MANAGER_COPA_PHASES) +
        `<h3 class="manager-section">LIBERTADORES</h3>
        <p class="manager-note">Desde as oitavas: 4 brasileiros (G4 da Série A) cruzando com
        4 argentinos, mais 8 clubes sul-americanos.</p>` +
        managerBracketHTML(managerState.libertadores, MANAGER_LIB_PHASES) +
        managerMundialHTML();
}
function managerMundialHTML() {
    const state = managerState;
    managerEnsureMundial(state);
    const f = state.mundial.fixture;
    let html = `<h3 class="manager-section">MUNDIAL</h3>
        <p class="manager-note">Último jogo do ano, jogo único: o campeão da
        Libertadores contra o <b>Barcelona</b> (liga provisória "Outras", só
        nesta versão). Empate no tempo normal = pênaltis, sem prorrogação.</p>`;
    if (f.home) {
        html += `<div class="wc-fixtures-list">${managerFixtureRowHTML(f)}</div>`;
        if (state.mundial.pen) {
            html += `<p class="manager-note">Pênaltis: ${state.mundial.pen.a} - ${state.mundial.pen.b}.</p>`;
        }
    } else {
        html += `<p class="manager-note">Campeão da Libertadores (a definir) x
            ${managerCrestHTML(f.away)} ${managerTeamName(f.away)}</p>`;
    }
    if (state.mundial.champion) {
        html += `<p class="manager-note">🏆 Campeão mundial: <b>${managerTeamName(state.mundial.champion)}</b></p>`;
    }
    return html;
}

// Escolha de como participar do próximo jogo (vale só pra esta partida;
// a última escolha fica marcada como padrão).
function managerPlayButtonsHTML() {
    const last = managerState.lastPlayMode || 'ASSISTIR';
    const mark = mode => mode === last ? ' ★' : '';
    return `<div class="manager-actions">
        <button class="menu-btn" data-play-mode="JOGAR">🎮 JOGAR — CONTROLAR O TIME${mark('JOGAR')}</button>
        <button class="menu-btn" data-play-mode="ASSISTIR">📋 ASSISTIR / ÁREA TÉCNICA${mark('ASSISTIR')}</button>
        <button class="menu-btn menu-btn-alt" data-play-mode="SIMULAR">⏩ SIMULAR RESULTADO${mark('SIMULAR')}</button>
    </div>
    <p class="manager-note">Jogar = você controla os jogadores em campo.
    Assistir = seu time joga sozinho com a sua tática e você comanda da área
    técnica. Simular = placar na hora, sem abrir a partida. ★ = sua última escolha.</p>`;
}
function managerBindPlayButtons(scopeEl) {
    (scopeEl || document).querySelectorAll('[data-play-mode]').forEach(btn => {
        btn.addEventListener('click', () =>
            managerPlayNext(btn.getAttribute('data-play-mode')));
    });
}
function renderManagerHub() {
    const el = managerContentEl();
    const state = managerState;
    managerEnsureHistory(state);
    if (!MANAGER_HUB_TABS.some(t => t.key === managerHubTab)) managerHubTab = 'INICIO';
    let body = '';
    if (managerHubTab === 'INICIO') body = managerInicioHTML();
    else if (managerHubTab === 'CALENDARIO') body = managerCalendarHTML();
    else if (managerHubTab === 'JOGOS') body = managerCurrentGamesHTML();
    else if (managerHubTab === 'TABELA') body = managerTabelaHTML();
    else if (managerHubTab === 'COPAS') body = managerCopasHTML();
    else if (managerHubTab === 'HISTORICO') body = managerHistoryHTML();
    else if (managerHubTab === 'ESCALACAO') body = '<div id="manager-setup-slot"></div>';

    el.innerHTML = `<h2 class="menu-title manager-title">MODO DIRIGENTE<br>
        <span class="subtitle">${managerTeamName(state.myTeamId)} · SÉRIE ${managerMyDivision(state)} · TEMPORADA ${state.season} (${managerSeasonYear(state.season)})</span></h2>
        <nav class="manager-tabs manager-main-tabs">` +
        MANAGER_HUB_TABS.map(t =>
            `<button class="manager-tab-btn${t.key === managerHubTab ? ' active' : ''}"
                data-tab="${t.key}">${t.label}</button>`).join('') +
        `</nav>` + managerPositionStripHTML(state) + body;
    el.scrollTop = 0;

    el.querySelectorAll('[data-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            managerHubTab = btn.getAttribute('data-tab');
            renderManagerHub();
        });
    });
    el.querySelectorAll('[data-history-comp]').forEach(btn => {
        btn.addEventListener('click', () => {
            managerHistoryCompetition = btn.getAttribute('data-history-comp');
            renderManagerHub();
        });
    });
    el.querySelectorAll('[data-division]').forEach(btn => {
        btn.addEventListener('click', () => {
            managerHubTab = btn.getAttribute('data-division');
            // Aba Tabela mostrando a divisão escolhida (managerTabelaHTML lê managerHubTab).
            const keep = managerHubTab;
            managerHubTab = 'TABELA';
            renderManagerHubWithDivision(keep);
        });
    });
    const bind = (id, fn) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', fn);
    };
    managerBindPlayButtons(el);
    bind('btn-manager-setup', () => { managerHubTab = 'ESCALACAO'; renderManagerHub(); });
    bind('btn-manager-menu', managerBackToMenu);
    bind('btn-manager-restart', () => {
        if (confirm('Recomeçar a carreira do zero? A temporada atual será apagada.')) {
            managerClearSave();
            managerState = null;
            renderManagerTeamPicker();
        }
    });
    bind('btn-manager-new-season', managerNewSeason);
    if (managerHubTab === 'ESCALACAO') renderManagerSetup();
}
// Tabela de uma divisão específica sem perder a aba principal TABELA.
let managerTableDivision = null;
function renderManagerHubWithDivision(division) {
    managerTableDivision = division;
    renderManagerHub();
}
function managerNewSeason() {
    const s = managerState.summary;
    if (!s) return;
    const keep = {
        myTeamId: managerState.myTeamId,
        season: managerState.season + 1,
        formation: managerState.formation,
        tactics: managerState.tactics,
        lineup: managerState.lineup,
        lineupFormation: managerState.lineupFormation,
        lastPlayMode: managerState.lastPlayMode,
        history: managerState.history || []
    };
    managerState = managerCreateSeason({
        myTeamId: keep.myTeamId,
        season: keep.season,
        divisions: s.nextDivisions,
        libertadoresQualified: s.libertadoresQualified,
        formation: keep.formation,
        tactics: keep.tactics,
        lineup: keep.lineup,
        lineupFormation: keep.lineupFormation,
        lastPlayMode: keep.lastPlayMode,
        history: keep.history
    });
    managerHubTab = 'INICIO';
    managerSave();
    renderManagerHub();
}

// ---------- Escalação e tática ----------
function managerRestoreManualLineup() {
    const state = managerState;
    manualLineup1 = null; manualLineupTeamId = null; manualLineupFormation = null;
    if (!state.lineup || state.lineupFormation !== state.formation ||
        state.lineup.length !== 11) return false;
    const squad = generateSquadForTeam(state.myTeamId);
    const players = state.lineup.map(saved =>
        squad.find(p => p.number === saved.number && p.name === saved.name));
    if (players.some(p => !p)) return false;
    manualLineup1 = players;
    manualLineupTeamId = state.myTeamId;
    manualLineupFormation = state.formation;
    return true;
}
function managerStartersPreview() {
    const state = managerState;
    const squad = generateSquadForTeam(state.myTeamId);
    const slots = getFormationCoordinates(state.formation, 1);
    if (managerRestoreManualLineup()) return { starters: manualLineup1, manual: true };
    return {
        starters: pickStartersFromSquad(squad, slots).starters.map(e => e.player),
        manual: false
    };
}
function managerPrepareTeamGlobals() {
    myTeamId = managerState.myTeamId;
    myTeamData = teamsData[managerState.myTeamId];
    playerFormation = managerState.formation;
    applyUserTactics(managerState.tactics || userTactics, true);
    managerRestoreManualLineup();
}
function renderManagerSetup() {
    const slot = document.getElementById('manager-setup-slot');
    const el = slot || managerContentEl();
    const state = managerState;
    managerDraftTactics = cloneTactics(state.tactics || userTactics);
    const preview = managerStartersPreview();
    const event = managerNextEvent(state);
    const fixture = managerEventMyFixture(state, event);
    const oppId = fixture
        ? (fixture.home === state.myTeamId ? fixture.away : fixture.home) : null;
    const oppStyle = oppId && state.teamStyles ? state.teamStyles[oppId] : null;

    el.innerHTML = `<p class="manager-note">Próximo compromisso:
        <b>${managerEventLabel(state, event)}</b>${oppId
            ? ` contra <b>${managerTeamName(oppId)}</b> no estilo <b>${TACTIC_STYLES[oppStyle].label}</b>`
            : ''}.</p>
        <div class="manager-card">
            <div class="manager-card-title">FORMAÇÃO</div>
            <div class="manager-formation-row">` +
        MANAGER_FORMATIONS.map(form =>
            `<button class="tactics-btn manager-form-btn${form === state.formation ? ' active' : ''}"
                data-form="${form}">${form}</button>`).join('') +
        `</div>
            <div class="manager-card-title" style="margin-top:14px;">TITULARES (${preview.manual ? 'SUA ESCOLHA' : 'AUTOMÁTICO'})</div>
            <div class="manager-starters">` +
        preview.starters.map(p =>
            `<span>#${p.number} ${p.name} <b>${p.overall}</b></span>`).join('') +
        `</div>
            <div class="manager-actions">
                <button id="btn-manager-lineup" class="menu-btn menu-btn-alt">✏️ ESCALAR TIME</button>
            </div>
        </div>
        <div class="manager-card">
            <div class="manager-card-title">ESTILO E MENTALIDADE</div>
            <div id="manager-tactics-editor"></div>
            <p class="manager-note" id="manager-tactics-summary"></p>
        </div>
        ` + managerPlayButtonsHTML() + `
        <div class="manager-actions">
            <button id="btn-manager-setup-back" class="menu-btn menu-btn-alt">VOLTAR AO INÍCIO</button>
        </div>`;

    const summaryEl = document.getElementById('manager-tactics-summary');
    const updateSummary = () => {
        summaryEl.innerText = 'Seu time entra em campo assim: ' +
            tacticSummary(managerDraftTactics) + ' · ' + state.formation;
    };
    renderTacticsEditor(document.getElementById('manager-tactics-editor'),
        managerDraftTactics, () => {
            state.tactics = cloneTactics(managerDraftTactics);
            managerSave();
            updateSummary();
        });
    updateSummary();

    el.querySelectorAll('.manager-form-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            state.formation = btn.getAttribute('data-form');
            managerSave();
            renderManagerHub();
        });
    });
    document.getElementById('btn-manager-lineup').addEventListener('click', () => {
        managerPrepareTeamGlobals();
        managerLineupBackHandler = () => renderManagerHub();
        openLineupEditor('PREMATCH', () => {
            managerLineupBackHandler = null;
            if (manualLineup1 && manualLineup1.length === 11) {
                state.lineup = manualLineup1.map(p => ({ name: p.name, number: p.number }));
                state.lineupFormation = state.formation;
                managerSave();
            }
            renderManagerHub();
        });
    });
    document.getElementById('btn-manager-setup-back').addEventListener('click', () => {
        managerHubTab = 'INICIO';
        renderManagerHub();
    });
    managerBindPlayButtons(el);
}

// ---------- Partida do próximo compromisso ----------
// mode: 'JOGAR' (você controla os jogadores, modo 1 jogador do V3),
// 'ASSISTIR' (CPU joga com a sua tática, você comanda da área técnica) ou
// 'SIMULAR' (placar instantâneo, sem abrir a partida).
function managerPlayNext(mode) {
    const state = managerState;
    if (!state || state.finished) return;
    managerEnsureMundial(state);
    const event = managerNextEvent(state);
    const fixture = managerEventMyFixture(state, event);
    if (!fixture || fixture.played) { renderManagerHub(); return; }
    const playMode = ['JOGAR', 'ASSISTIR', 'SIMULAR'].indexOf(mode) !== -1
        ? mode : (state.lastPlayMode || 'ASSISTIR');
    state.lastPlayMode = playMode;
    if (playMode === 'SIMULAR') {
        managerCompleteEvent(state, null);
        managerSave();
        managerHubTab = 'INICIO';
        renderManagerHub();
        return;
    }
    const oppId = fixture.home === state.myTeamId ? fixture.away : fixture.home;
    const tie = managerEventMyTie(state, event);

    managerPrepareTeamGlobals();
    tournamentCoachMode = playMode === 'ASSISTIR';
    activeChampionship = 'MANAGER';
    // Na volta do mata-mata, o gancho de pênaltis por agregado fica armado;
    // no Mundial, empate no tempo normal vai direto pros pênaltis.
    managerPlayingTie = (tie && event.leg === 2) ? tie : null;
    managerPlayingMundial = event.type === 'MUNDIAL';

    const oppStyle = (state.teamStyles && state.teamStyles[oppId]) || 'EQUILIBRADO';
    const oppTactics = applyStyleToTactics(normalizeTactics(null), oppStyle);
    const diff = managerTeamOverall(oppId) - managerTeamOverall(state.myTeamId);
    oppTactics.mentality = diff >= 6 ? 3 : (diff <= -6 ? 1 : 2);
    managerMatchOpponentTactics = oppTactics;

    startVisualMatch(state.myTeamId, oppId,
        playMode === 'JOGAR' ? false : 'COACH', (scoreMine, scoreOpp, result) => {
        // O motor põe seu time como time 1; o mando do confronto é só do calendário.
        if (fixture.home === state.myTeamId) { fixture.hg = scoreMine; fixture.ag = scoreOpp; }
        else { fixture.ag = scoreMine; fixture.hg = scoreOpp; }
        fixture.played = true;
        // O que você mudou na área técnica fica valendo para a carreira.
        state.formation = playerFormation;
        state.tactics = cloneTactics(teamTactics[1]);
        if (state.lineupFormation !== state.formation) {
            state.lineup = null;
            state.lineupFormation = null;
        }
        let myPenResult = null;
        if (result && result.penalties) {
            const mineWon = result.penalties.winnerTeam === 1;
            if (tie) {
                myPenResult = {
                    a: tie.a === state.myTeamId ? result.penalties.score1 : result.penalties.score2,
                    b: tie.b === state.myTeamId ? result.penalties.score1 : result.penalties.score2,
                    winner: mineWon ? state.myTeamId : oppId
                };
            } else if (event.type === 'MUNDIAL') {
                // Seu time é o mandante (campeão da Libertadores): a = seus pênaltis.
                myPenResult = {
                    a: result.penalties.score1,
                    b: result.penalties.score2,
                    winner: mineWon ? state.myTeamId : oppId
                };
            }
        }
        managerPlayingTie = null;
        managerPlayingMundial = false;
        managerMatchOpponentTactics = null;
        managerCompleteEvent(state, myPenResult);
        managerSave();
        managerHubTab = 'INICIO';
        managerShowScreen();
        if (typeof playBrasileiraoMusic === 'function') playBrasileiraoMusic();
        renderManagerHub();
    // Contexto LEAGUE de propósito: empate termina empatado no motor e quem
    // manda pros pênaltis é o gancho do Dirigente (agregado/Mundial), sem
    // prorrogação.
    }, { kind: 'LEAGUE', knockout: false }, () => {
        // Voltou no pré-jogo: nada foi jogado, carreira intacta.
        managerPlayingTie = null;
        managerPlayingMundial = false;
        managerMatchOpponentTactics = null;
        managerShowScreen();
        renderManagerHub();
    });
}

if (typeof document !== 'undefined' && document.getElementById) {
    const managerBtn = document.getElementById('btn-manager');
    if (managerBtn) managerBtn.addEventListener('click', openManager);
}
