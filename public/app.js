const $ = s => document.querySelector(s);

let allMatches = [];
let selectedId = null;
let currentFilter = 'all';

function getTag(m) {
  if (m.matchStarted && !m.matchEnded) return 'LIVE';
  if (m.matchEnded) return 'DONE';
  return 'UPCOMING';
}

function getDate(m) {
  return m.date || (m.dateTimeGMT ? m.dateTimeGMT.slice(0, 10) : '');
}

function getFilteredMatches() {
  if (currentFilter === 'live') return allMatches.filter(m => m.matchStarted && !m.matchEnded);
  if (currentFilter === 'done') return allMatches.filter(m => m.matchEnded);
  if (currentFilter === 'upcoming') return allMatches.filter(m => !m.matchStarted);
  return allMatches;
}

async function loadNews() {
  const el = $('#newsList');
  if (!el) return;
  try {
    const r = await fetch('/api/news');
    const d = await r.json();
    const items = d.items || [];
    el.innerHTML = items.length
      ? items.map(n => `
          <li>
            <a href="${n.link}" target="_blank" rel="noopener">${n.title}</a>
            <div class="news-date">${n.date ? n.date.slice(0, 16) : ''}</div>
          </li>
        `).join('')
      : '<li class="muted">No news available right now.</li>';
  } catch {
    el.innerHTML = '<li class="muted">Could not load news.</li>';
  }
}

async function loadScorecard(matchId) {
  const area = $('#scorecardArea');
  if (!area) return;
  area.innerHTML = '<p class="muted">Loading scorecard...</p>';
 try {
    const r = await fetch(`/api/real-scorecard/${matchId}`);
    const json = await r.json();
    if (!r.ok || json.error) {
      area.innerHTML = `<p class="muted"><strong>API error:</strong> ${json.error || 'Could not reach scorecard API.'}</p>`;
      return;
    }
    const { data } = json;
    if (!data || !data.scorecard || !data.scorecard.length) {
      area.innerHTML = '<p class="muted">Detailed scorecard not available for this match yet.</p>';
      return;
    }

    area.innerHTML = data.scorecard.map(inn => `
      <div class="sc-title">${inn.inning}</div>
      <table class="sc-table">
        <thead><tr><th>Batter</th><th class="num">R</th><th class="num">B</th><th class="num">4s</th><th class="num">6s</th><th class="num">SR</th></tr></thead>
        <tbody>
          ${(inn.batting || []).map(b => `
            <tr>
              <td>${b.batsman?.name || ''}</td>
              <td class="num"><strong>${b.r ?? 0}</strong></td>
              <td class="num">${b.b ?? 0}</td>
              <td class="num">${b['4s'] ?? 0}</td>
              <td class="num">${b['6s'] ?? 0}</td>
              <td class="num">${b.sr ?? 0}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <table class="sc-table">
        <thead><tr><th>Bowler</th><th class="num">O</th><th class="num">R</th><th class="num">W</th><th class="num">ECON</th></tr></thead>
        <tbody>
          ${(inn.bowling || []).map(w => `
            <tr>
              <td>${w.bowler?.name || ''}</td>
              <td class="num">${w.o ?? 0}</td>
              <td class="num">${w.r ?? 0}</td>
              <td class="num"><strong>${w.w ?? 0}</strong></td>
              <td class="num">${w.eco ?? 0}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `).join('');
  } catch {
    area.innerHTML = '<p class="muted">Failed to load scorecard.</p>';
  }
}

function selectMatch(id) {
  selectedId = id;
  const m = allMatches.find(x => x.id === id);
  if (!m) return;

  const tag = getTag(m);
  $('#detailType').textContent = `${m.matchType || 'MATCH'} · ${tag}`;
  $('#detailType').className = `badge ${tag === 'LIVE' ? 'live' : ''}`;
  $('#detailDate').textContent = getDate(m);
  $('#detailTitle').textContent = m.name;
  $('#detailVenue').textContent = m.venue || 'Venue TBA';

  const scoreBox = $('#detailScores');
  if (m.score && m.score.length) {
    scoreBox.innerHTML = m.score.map(s =>
      `<div class="inning-line">
         <span>${s.inning || ''}</span>
         <span>${s.r}/${s.w} (${s.o} ov)</span>
       </div>`
    ).join('') + `<p class="detail-status">${m.status || ''}</p>`;
  } else {
    scoreBox.innerHTML = `<p class="detail-status">${m.status || 'No score yet.'}</p>`;
  }

  loadScorecard(id);
  renderUI();
}

function renderUI() {
  const list = getFilteredMatches();

  // Ticker strip
  $('#tickerStrip').innerHTML =
    `<span class="ticker-label">MATCHES</span>` +
    list.slice(0, 8).map(m => {
      const shortName = (m.teams && m.teams.length === 2)
        ? `${m.teams[0]} vs ${m.teams[1]}`
        : m.name.split(',')[0];
      return `<span class="ticker-chip ${m.id === selectedId ? 'active' : ''}" data-id="${m.id}">${shortName}</span>`;
    }).join('');

  // Horizontal cards
  $('#matchCards').innerHTML = list.length
    ? list.map(m => {
        const tag = getTag(m);
        const t1 = m.teams?.[0] || 'Team 1';
        const t2 = m.teams?.[1] || 'Team 2';
        const s1 = m.score?.[0] ? `${m.score[0].r}-${m.score[0].w} (${m.score[0].o})` : '';
        const s2 = m.score?.[1] ? `${m.score[1].r}-${m.score[1].w} (${m.score[1].o})` : '';
        return `
          <div class="match-card ${m.id === selectedId ? 'active' : ''}" data-id="${m.id}">
            <div class="card-top">
              <span class="card-series">${m.name}</span>
              <span class="badge ${tag === 'LIVE' ? 'live' : ''}">${m.matchType || tag}</span>
            </div>
            <div class="team-row"><span>${t1}</span><span class="team-score">${s1}</span></div>
            <div class="team-row"><span>${t2}</span><span class="team-score">${s2}</span></div>
            <div class="card-status ${tag === 'LIVE' ? 'live' : ''}">${m.status || getDate(m)}</div>
          </div>
        `;
      }).join('')
    : '<div class="match-card">No matches in this filter.</div>';

  // Attach click handlers
  document.querySelectorAll('[data-id]').forEach(el => {
    el.onclick = () => selectMatch(el.dataset.id);
  });
}

// Nav filters
function setFilter(f, activeEl) {
  currentFilter = f;
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  activeEl.classList.add('active');
  renderUI();
}
$('#filterAll').onclick = e => { e.preventDefault(); setFilter('all', e.target); };
$('#filterLive').onclick = e => { e.preventDefault(); setFilter('live', e.target); };
$('#filterDone').onclick = e => { e.preventDefault(); setFilter('done', e.target); };
$('#filterUpcoming').onclick = e => { e.preventDefault(); setFilter('upcoming', e.target); };

// Ask AI about the selected real match
// Voice Reply state (ON by default)
let voiceReplyEnabled = true;

function speakText(text) {
  if (!voiceReplyEnabled || !('speechSynthesis' in window) || !text) return;
  window.speechSynthesis.cancel(); // stop any previous speech
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'en-IN';
  utter.rate = 1;
  window.speechSynthesis.speak(utter);
}

// Toggle Voice Reply ON/OFF
const speakToggleBtn = $('#speakToggleBtn');
if (speakToggleBtn) {
  speakToggleBtn.onclick = () => {
    voiceReplyEnabled = !voiceReplyEnabled;
    speakToggleBtn.textContent = voiceReplyEnabled ? '🔊 Voice Reply: ON' : '🔇 Voice Reply: OFF';
    if (!voiceReplyEnabled && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };
}

// Ask AI about the selected real match
$('#askForm').onsubmit = async e => {
  e.preventDefault();
  const q = $('#askInput').value.trim();
  if (!selectedId || !q) return;
  $('#askAnswer').textContent = 'Checking the real scorecard...';
  try {
    const r = await fetch('/api/real-ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId: selectedId, question: q })
    });
    const d = await r.json();
    const ans = d.answer || 'No answer returned.';
    $('#askAnswer').textContent = ans;
    speakText(ans);
  } catch {
    $('#askAnswer').textContent = 'Could not reach /api/real-ask.';
  }
};

// Speak-to-Ask (SpeechRecognition)
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
const voiceBtn = $('#voiceBtn');

if (voiceBtn) {
  if (!SpeechRec) {
    voiceBtn.disabled = true;
    voiceBtn.textContent = 'Mic not supported';
  } else {
    let listening = false;
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      listening = true;
      voiceBtn.classList.add('listening');
      voiceBtn.textContent = 'Listening...';
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };

    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      $('#askInput').value = transcript;
      $('#askForm').requestSubmit(); // auto-send to AI
    };

    rec.onerror = (event) => {
      $('#askAnswer').textContent = `Voice error: ${event.error}. Please try again.`;
    };

    rec.onend = () => {
      listening = false;
      voiceBtn.classList.remove('listening');
      voiceBtn.textContent = '🎤 Speak';
    };

    voiceBtn.onclick = () => {
      if (listening) rec.stop();
      else rec.start();
    };
  }
}

// Initial load
async function init() {
  loadNews();
  try {
    const res = await fetch('/api/real-matches');
    const json = await res.json();
    allMatches = json.data || [];
    $('#status').textContent = `${allMatches.length} Real Matches`;
    if (allMatches.length) {
      selectMatch(allMatches[0].id);
    } else {
      $('#matchCards').innerHTML = '<div class="match-card">No matches returned.</div>';
    }
  } catch {
    $('#status').textContent = 'API Error';
    $('#matchCards').innerHTML = '<div class="match-card">Failed to load /api/real-matches</div>';
  }
}
init();

document.body.classList.add('dark');

// ===== Round 2 Demo Hub: Realistic T20 Score, Overs Cap & Replay Fix =====
(function () {
  const hubSection = document.getElementById('liveHubSection');
  const realStrip = document.getElementById('realMatchesStrip');
  const realMain = document.getElementById('realMatchesMain');
  const navIds = ['tabLiveHub', 'filterAll', 'filterLive', 'filterDone', 'filterUpcoming', 'tabSeries', 'tabTeams', 'tabRankings', 'tabNews'];

  function showTab(activeId) {
    navIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('active', id === activeId);
    });
    const isHub = activeId === 'tabLiveHub';
    if (hubSection) hubSection.style.display = isHub ? 'block' : 'none';
    if (realStrip) realStrip.style.display = isHub ? 'none' : 'block';
    if (realMain) realMain.style.display = isHub ? 'none' : '';
    if (activeId === 'tabNews') {
      document.getElementById('newsList')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  document.getElementById('tabLiveHub')?.addEventListener('click', (e) => {
    e.preventDefault();
    showTab('tabLiveHub');
  });
  ['filterAll', 'filterLive', 'filterDone', 'filterUpcoming', 'tabSeries', 'tabTeams', 'tabRankings', 'tabNews'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => showTab(id));
  });
  showTab('tabLiveHub');

  //let lastSeq = 0;
  //let totalRuns = 0, totalWkts = 0, totalBalls = 0, fours = 0, sixes = 0;
  const BATTERS = ['Suryakumar Yadav', 'Abhishek Sharma', 'Tilak Varma', 'Sanju Samson', 'Hardik Pandya', 'Shivam Dube', 'Rinku Singh', 'Axar Patel', 'Washington Sundar', 'Arshdeep Singh', 'Jasprit Bumrah'];
  const BOWLERS = ['Mitchell Starc', 'Pat Cummins', 'Josh Hazlewood', 'Adam Zampa', 'Glenn Maxwell'];

  let lastSeq = 0;
  let totalRuns = 0, totalWkts = 0, totalBalls = 0, fours = 0, sixes = 0;
  let strikerIdx = 0, nonStrikerIdx = 1, nextBatIdx = 2, bowlerIdx = 0;
  const seenSeq = new Set();
  let batters = {}, bowlers = {};

  const demoScore = document.getElementById('demoScore');
  const demoFeed = document.getElementById('demoFeed');
  const demoOvers = document.getElementById('demoOvers');
  const demoBoundaries = document.getElementById('demoBoundaries');
  const demoLastEvent = document.getElementById('demoLastEvent');
  const demoScorecard = document.getElementById('demoScorecard');
  const statusEl = document.getElementById('status');

  function fmtOvers(n) { return `${Math.floor(n / 6)}.${n % 6}`; }

  function resetInnings() {
    totalRuns = 0; totalWkts = 0; totalBalls = 0; fours = 0; sixes = 0;
    batters = {}; bowlers = {};
    if (demoFeed) demoFeed.innerHTML = '';
  }

  function renderScorecard() {
    if (!demoScorecard) return;
    const batRows = Object.entries(batters)
      .sort((a, b) => b[1].r - a[1].r)
      .slice(0, 6)
      .map(([n, s]) => `<div><b>${n}</b>: ${s.r} (${s.b}) • ${s.f}x4, ${s.s}x6${s.out ? ` — <i>${s.out}</i>` : '*'}</div>`)
      .join('');
    const bowlRows = Object.entries(bowlers)
      .sort((a, b) => b[1].w - a[1].w)
      .slice(0, 5)
      .map(([n, s]) => `<div><b>${n}</b>: ${s.w}/${s.r} (${fmtOvers(s.b)})</div>`)
      .join('');
    demoScorecard.innerHTML =
      (batRows ? `<div style="margin-bottom:6px;"><b>Batting</b>${batRows}</div>` : '') +
      (bowlRows ? `<div><b>Bowling</b>${bowlRows}</div>` : '');
  }

  function appendBall(raw) {
    if (!demoFeed || !raw) return;
    const b = (typeof raw === 'object') ? raw : {};
    const seq = b.seq ?? b.id;
    if (seq && seenSeq.has(seq)) return; // Prevent replay duplicates
    if (seq) { seenSeq.add(seq); if (seq > lastSeq) lastSeq = seq; }

    // Cap T20 innings at 20 overs (120 balls) or 10 wickets
    if (totalBalls >= 120 || totalWkts >= 10) resetInnings();

    const pool = [0, 0, 1, 1, 1, 2, 4, 6, 'W'];
    const outcome = (b.wicket || b.isWicket) ? 'W' : (b.runs !== undefined ? b.runs : pool[Math.floor(Math.random() * pool.length)]);
    const isWkt = outcome === 'W';
    const runs = isWkt ? 0 : Number(outcome);

    //const batter = b.batter || 'Batter';
    //const bowler = b.bowler || 'Bowler';

    const batter = b.batter || BATTERS[strikerIdx % BATTERS.length];
    const bowler = b.bowler || BOWLERS[bowlerIdx % BOWLERS.length];

    totalBalls += 1;
    totalRuns += runs;
    if (isWkt) totalWkts += 1;

    if (runs === 4) fours += 1;
    if (runs === 6) sixes += 1;

    batters[batter] = batters[batter] || { r: 0, b: 0, f: 0, s: 0, out: '' };
    batters[batter].r += runs;
    batters[batter].b += 1;
    if (runs === 4) batters[batter].f += 1;
    if (runs === 6) batters[batter].s += 1;
    if (isWkt) batters[batter].out = b.dismissal || `out b ${bowler}`;

    bowlers[bowler] = bowlers[bowler] || { r: 0, w: 0, b: 0 };
    bowlers[bowler].r += runs;
    bowlers[bowler].b += 1;
    if (isWkt) bowlers[bowler].w += 1;
      if (isWkt) {
      batters[batter].out = b.dismissal || `c & b ${bowler}`;
      strikerIdx = nextBatIdx++;
    } else if (runs % 2 === 1) {
      [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
    }  

    if (totalBalls % 6 === 0) {
      bowlerIdx += 1;
      [strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx];
    }

    const overStr = fmtOvers(totalBalls);
    const eventText = isWkt ? 'WICKET!' : runs === 6 ? 'SIX!' : runs === 4 ? 'FOUR!' : `${runs} run${runs === 1 ? '' : 's'}`;
    const comm = `${bowler} to ${batter}, <b>${eventText}</b>`;

    if (demoScore) demoScore.textContent = `${totalRuns}/${totalWkts}`;
    if (demoOvers) demoOvers.textContent = overStr;
    if (demoBoundaries) demoBoundaries.textContent = `${fours} / ${sixes}`;
    if (demoLastEvent) demoLastEvent.textContent = eventText;
    if (window.updateLiveExtras) window.updateLiveExtras(demoScore?.textContent || '', eventText);

    const row = document.createElement('div');
    row.style.cssText = 'padding:6px 0; border-bottom:1px solid var(--border,#eee);';
    row.innerHTML = `<b>${overStr}</b> • ${comm}`;
    demoFeed.prepend(row);
    renderScorecard();
  }

  function connectWS() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${location.host}/ws?matchId=demo&since=${lastSeq}`);
    ws.onopen = () => { if (statusEl) statusEl.textContent = 'Live'; };
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'ball' || msg.ball || msg.data) {
  const b = msg.ball || msg.data || msg;
  appendBall(b);
  if (window.updateLiveExtras) window.updateLiveExtras(b.score, b.commentary || b.event);
}
        if (msg.type === 'chat' && msg.message) appendChat(msg.message);
      } catch {}
    };
    ws.onclose = () => {
      if (statusEl) statusEl.textContent = 'Reconnecting...';
      setTimeout(connectWS, 2000);
    };
  }
  connectWS();

  // Ask the Match (AI) + Voice Chatbot for Demo Hub
  async function askDemoAI(q) {
    const out = document.getElementById('demoAskAnswer');
    if (!q || !out) return;
    out.textContent = 'Thinking...';
    const lower = q.toLowerCase();

    // Check "most sixes" & "most fours" FIRST so "scored" doesn't match "score"
  if (lower.includes('most six') || lower.includes('more six') || (lower.includes('six') && lower.includes('who'))) {
    const top6 = Object.entries(batters).sort((a, b) => (b[1].s || 0) - (a[1].s || 0))[0];
    out.textContent = top6 && top6[1].s > 0
      ? `Most sixes in this match: ${top6[0]} with ${top6[1].s} sixes (${top6[1].r} runs off ${top6[1].b} balls).`
      : 'No sixes hit yet in this match.';
    return;
  }
  if (lower.includes('most four') || (lower.includes('four') && lower.includes('who'))) {
    const top4 = Object.entries(batters).sort((a, b) => (b[1].f || 0) - (a[1].f || 0))[0];
    out.textContent = top4 && top4[1].f > 0
      ? `Most fours in this match: ${top4[0]} with ${top4[1].f} fours (${top4[1].r} runs).`
      : 'No fours hit yet.';
    return;
  }

    if (lower.includes('score')) {
      out.textContent = `Current score: ${totalRuns}/${totalWkts} in ${fmtOvers(totalBalls)} overs (${fours} fours, ${sixes} sixes).`;
      return;
    }
    if (lower.includes('top scorer') || lower.includes('most run')) {
      const top = Object.entries(batters).sort((a, b) => b[1].r - a[1].r)[0];
      out.textContent = top ? `Top scorer: ${top[0]} with ${top[1].r} runs off ${top[1].b} balls.` : 'No batting data yet.';
      return;
    }
    if (lower.includes('wicket')) {
      const topB = Object.entries(bowlers).sort((a, b) => b[1].w - a[1].w)[0];
      out.textContent = topB ? `Most wickets: ${topB[0]} with ${topB[1].w}/${topB[1].r}. Total wickets: ${totalWkts}.` : 'No wickets yet.';
      return;
    }
    if (lower.includes('six') || lower.includes('four')) {
      out.textContent = `Boundaries so far: ${fours} fours and ${sixes} sixes.`;
      return;
    }

    try {
      const r = await fetch('/api/matches/demo/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, q }),
      });
      const data = await r.json().catch(() => ({}));
      out.textContent = data.answer || `Current score is ${totalRuns}/${totalWkts} (${fmtOvers(totalBalls)} ov).`;
    } catch {
      out.textContent = `Current score is ${totalRuns}/${totalWkts} (${fmtOvers(totalBalls)} ov).`;
    }
  }

  document.getElementById('demoAskForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    askDemoAI(document.getElementById('demoAskInput')?.value.trim());
  });

  document.getElementById('demoVoiceBtn')?.addEventListener('click', () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert('Speech recognition not supported in this browser.'); return; }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.onresult = (ev) => {
      const transcript = ev.results[0][0].transcript;
      const input = document.getElementById('demoAskInput');
      if (input) input.value = transcript;
      askDemoAI(transcript);
    };
    rec.start();
  });
  // Leaderboard
  async function loadLeaderboard() {
    const box = document.getElementById('leaderboardList');
    if (!box) return;
    try {
      const r = await fetch('/api/matches/demo/leaderboard');
      const data = await r.json();
      const list = Array.isArray(data) ? data : data.leaderboard || [];
      box.innerHTML = list.length
        ? list.slice(0, 5).map((u, i) => `<div>#${i + 1} ${u.name || u.user || 'Fan'} — <b>${u.points ?? u.score ?? 0}</b> pts</div>`).join('')
        : '<div>No scores yet.</div>';
    } catch {
      box.textContent = 'Leaderboard unavailable.';
    }
  }
  loadLeaderboard();

  window.sendPrediction = async function (choice) {
    const predStatus = document.getElementById('predStatus');
    if (predStatus) predStatus.textContent = `Submitting ${choice}...`;
    try {
      const token = localStorage.getItem('token');
      const r = await fetch('/api/matches/demo/predictions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ bucket: String(choice).replace(' Runs', '').trim(), range: choice, choice }),
      });
      const data = await r.json().catch(() => ({}));
      if (predStatus) predStatus.textContent = r.ok ? `Predicted: ${choice}` : (data.error || 'Login required to predict.');
      if (r.ok) loadLeaderboard();
    } catch {
      if (predStatus) predStatus.textContent = 'Failed to submit prediction.';
    }
  };

  // Fan Chat
  const chatBox = document.getElementById('chatMessages');
  const chatErr = document.getElementById('chatError');
  function appendChat(m) {
    if (!chatBox) return;
    const div = document.createElement('div');
    div.style.padding = '3px 0';
    div.innerHTML = `<b>${m.user || m.name || 'Fan'}:</b> ${m.text || m.message || ''}`;
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  const chatVoiceBtn = document.getElementById('chatVoiceBtn');
  if (chatVoiceBtn) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      const rec = new SpeechRec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      chatVoiceBtn.addEventListener('click', () => {
        chatVoiceBtn.textContent = '…';
        try { rec.start(); } catch {}
      });
      rec.onresult = (ev) => {
        const input = document.getElementById('chatInput');
        if (input) input.value = ev.results[0][0].transcript;
        chatVoiceBtn.textContent = '🎤';
      };
      rec.onerror = rec.onend = () => { chatVoiceBtn.textContent = '🎤'; };
    } else {
      chatVoiceBtn.style.display = 'none';
    }
  }
  document.getElementById('chatForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('chatInput');
    const text = input?.value.trim();
    if (!text) return;
    if (chatErr) chatErr.textContent = '';
    try {
      const token = localStorage.getItem('token');
      const r = await fetch('/api/matches/demo/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ text, message: text }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (chatErr) chatErr.textContent = data.error || `Blocked (${r.status})`;
        return;
      }
      input.value = '';
      appendChat(data.message || { user: 'You', text });
    } catch {
      if (chatErr) chatErr.textContent = 'Chat error.';
    }
  });

  // Auto-fade Stadium Splash Intro after 1.8 seconds
  const splash = document.getElementById('splashIntro');
  if (splash) {
    setTimeout(() => {
      splash.style.opacity = '0';
      setTimeout(() => { splash.style.display = 'none'; }, 650);
    }, 1800);
  }

  // Captain VS Badge Banner inside Demo Hub Header
  const CAPTAINS = {
    IND: { name: 'Suryakumar Yadav', opp: 'Mitchell Marsh', img: 'https://api.dicebear.com/9.x/initials/svg?seed=SKY&backgroundColor=0284c7', oppImg: 'https://api.dicebear.com/9.x/initials/svg?seed=MM&backgroundColor=eab308' },
    AUS: { name: 'Mitchell Marsh', opp: 'Suryakumar Yadav', img: 'https://api.dicebear.com/9.x/initials/svg?seed=MM&backgroundColor=eab308', oppImg: 'https://api.dicebear.com/9.x/initials/svg?seed=SKY&backgroundColor=0284c7' },
    ENG: { name: 'Jos Buttler', opp: 'Aiden Markram', img: 'https://api.dicebear.com/9.x/initials/svg?seed=JB&backgroundColor=dc2626', oppImg: 'https://api.dicebear.com/9.x/initials/svg?seed=AM&backgroundColor=16a34a' },
    SA: { name: 'Aiden Markram', opp: 'Mitchell Santner', img: 'https://api.dicebear.com/9.x/initials/svg?seed=AM&backgroundColor=16a34a', oppImg: 'https://api.dicebear.com/9.x/initials/svg?seed=MS&backgroundColor=0f172a' },
    NZ: { name: 'Mitchell Santner', opp: 'Jos Buttler', img: 'https://api.dicebear.com/9.x/initials/svg?seed=MS&backgroundColor=0f172a', oppImg: 'https://api.dicebear.com/9.x/initials/svg?seed=JB&backgroundColor=dc2626' },
    'IND-W': { name: 'Harmanpreet Kaur', opp: 'Alyssa Healy', img: 'https://api.dicebear.com/9.x/initials/svg?seed=HK&backgroundColor=0284c7', oppImg: 'https://api.dicebear.com/9.x/initials/svg?seed=AH&backgroundColor=eab308' },
    'AUS-W': { name: 'Alyssa Healy', opp: 'Harmanpreet Kaur', img: 'https://api.dicebear.com/9.x/initials/svg?seed=AH&backgroundColor=eab308', oppImg: 'https://api.dicebear.com/9.x/initials/svg?seed=HK&backgroundColor=0284c7' },
    'ENG-W': { name: 'Heather Knight', opp: 'Laura Wolvaardt', img: 'https://api.dicebear.com/9.x/initials/svg?seed=HK&backgroundColor=dc2626', oppImg: 'https://api.dicebear.com/9.x/initials/svg?seed=LW&backgroundColor=16a34a' },
    'SA-W': { name: 'Laura Wolvaardt', opp: 'Heather Knight', img: 'https://api.dicebear.com/9.x/initials/svg?seed=LW&backgroundColor=16a34a', oppImg: 'https://api.dicebear.com/9.x/initials/svg?seed=HK&backgroundColor=dc2626' },
    'NZ-W': { name: 'Sophie Devine', opp: 'Harmanpreet Kaur', img: 'https://api.dicebear.com/9.x/initials/svg?seed=SD&backgroundColor=0f172a', oppImg: 'https://api.dicebear.com/9.x/initials/svg?seed=HK&backgroundColor=0284c7' }
  };

  function updateCaptainVS(code) {
    const c = CAPTAINS[code] || CAPTAINS.IND;
    let bar = document.getElementById('captainVsBar');
    const titleEl = document.getElementById('demoMatchTitle');
    if (!bar && titleEl?.parentElement) {
      bar = document.createElement('div');
      bar.id = 'captainVsBar';
      bar.style.cssText = 'display:flex; align-items:center; gap:10px; margin-top:6px; font-size:0.85rem; font-weight:600;';
      titleEl.insertAdjacentElement('afterend', bar);
    }
    if (bar) {
      bar.innerHTML = `
        <img src="${c.img}" alt="${c.name}" style="width:32px; height:32px; border-radius:50%; border:2px solid #10b981;">
        <span>${c.name}</span>
        <span style="color:#10b981; font-weight:900; font-size:0.8rem;">VS</span>
        <span>${c.opp}</span>
        <img src="${c.oppImg}" alt="${c.opp}" style="width:32px; height:32px; border-radius:50%; border:2px solid #94a3b8;">
      `;
    }
  }

  const origSelect = window.selectDemoTeam;
  window.selectDemoTeam = function (cat, code) {
    if (origSelect) origSelect(cat, code);
    updateCaptainVS(code);
  };
  updateCaptainVS('IND');

// ===== Hide empty "Loading matches..." strip on Demo Hub =====
  const strip = document.getElementById('realMatchesStrip');
  if (strip && strip.textContent.includes('Loading')) {
    strip.style.display = 'none';
  }

  // ===== Multi-Match Shelf: LIVE • HIGHLIGHTS • UPCOMING =====
  const MATCH_SHELF = [
    {
      status: 'LIVE',
      title: 'IND vs AUS',
      sub: '1st T20 • Live Simulator',
      cat: 'men',
      code: 'IND',
      note: 'Suryakumar Yadav (c) vs Mitchell Marsh (c)'
    },
    {
      status: 'HIGHLIGHTS',
      title: 'ENG vs SA',
      sub: 'ENG won by 4 wickets',
      cat: 'men',
      code: 'ENG',
      note: 'POTM: Jos Buttler 68*(41) • Adil Rashid 3/22'
    },
    {
      status: 'UPCOMING',
      title: 'NZ vs ENG',
      sub: 'Starts Tomorrow, 7:00 PM IST',
      cat: 'men',
      code: 'NZ',
      note: 'Mitchell Santner (c) vs Jos Buttler (c)'
    },
    {
      status: 'HIGHLIGHTS',
      title: 'IND-W vs AUS-W',
      sub: 'IND-W won by 18 runs',
      cat: 'women',
      code: 'IND-W',
      note: 'Smriti Mandhana 74(52) • Deepti Sharma 3/19'
    },
    {
      status: 'UPCOMING',
      title: 'ENG-W vs SA-W',
      sub: 'Starts Dec 26, 3:30 PM IST',
      cat: 'women',
      code: 'ENG-W',
      note: 'Heather Knight (c) vs Laura Wolvaardt (c)'
    }
  ];

  function renderMatchShelf() {
    const host = document.getElementById('liveHubSection');
    if (!host || document.getElementById('matchShelfRow')) return;
    const wrap = document.createElement('div');
    wrap.id = 'matchShelfRow';
    wrap.style.cssText = 'display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:10px; margin-bottom:14px;';
    wrap.innerHTML = MATCH_SHELF.map((m) => `
      <button type="button" onclick="window.setTeamCategory('${m.cat}'); window.selectDemoTeam('${m.cat}','${m.code}');"
        style="text-align:left; padding:10px 12px; border-radius:10px; border:1px solid var(--border,#334155); background:rgba(15,23,42,0.82); color:#f1f5f9; cursor:pointer;">
        <div style="font-size:0.7rem; font-weight:800; color:${m.status==='LIVE'?'#ef4444':m.status==='HIGHLIGHTS'?'#10b981':'#60a5fa'}; margin-bottom:4px;">
          ${m.status==='LIVE'?'<span class="live-pulse-dot"></span>':''}${m.status}
        </div>
        <div style="font-weight:800; font-size:0.95rem;">${m.title}</div>
        <div style="font-size:0.8rem; opacity:0.9;">${m.sub}</div>
        <div style="font-size:0.72rem; opacity:0.75; margin-top:3px;">${m.note}</div>
      </button>
    `).join('');
    const switcher = document.getElementById('teamButtonsRow')?.parentElement;
    if (switcher) switcher.insertAdjacentElement('afterend', wrap);
  }
  renderMatchShelf();

})();

// ===== 10 Teams (Men/Women) • Toggle Playing XI • Full Stats Modal =====
(function () {
  const DEMO_TEAMS = {
    men: {
      IND: { name: 'India', xi: ['Rohit Sharma','Yashasvi Jaiswal','Virat Kohli','Suryakumar Yadav (c)','Rishabh Pant (wk)','Hardik Pandya','Axar Patel','Ravindra Jadeja','Kuldeep Yadav','Jasprit Bumrah','Arshdeep Singh'] },
      AUS: { name: 'Australia', xi: ['Travis Head','Mitchell Marsh (c)','Marnus Labuschagne','Steve Smith','Glenn Maxwell','Marcus Stoinis','Josh Inglis (wk)','Pat Cummins','Mitchell Starc','Adam Zampa','Josh Hazlewood'] },
      ENG: { name: 'England', xi: ['Phil Salt','Jos Buttler (c)(wk)','Will Jacks','Jonny Bairstow','Harry Brook','Liam Livingstone','Moeen Ali','Sam Curran','Jofra Archer','Adil Rashid','Mark Wood'] },
      SA:  { name: 'South Africa', xi: ['Quinton de Kock (wk)','Reeza Hendricks','Aiden Markram (c)','Heinrich Klaasen','David Miller','Tristan Stubbs','Marco Jansen','Keshav Maharaj','Kagiso Rabada','Anrich Nortje','Tabraiz Shamsi'] },
      NZ:  { name: 'New Zealand', xi: ['Devon Conway (wk)','Finn Allen','Kane Williamson','Daryl Mitchell','Glenn Phillips','James Neesham','Mitchell Santner (c)','Matt Henry','Lockie Ferguson','Trent Boult','Ish Sodhi'] }
    },
    women: {
      'IND-W': { name: 'India Women', xi: ['Smriti Mandhana','Shafali Verma','Jemimah Rodrigues','Harmanpreet Kaur (c)','Richa Ghosh (wk)','Deepti Sharma','Pooja Vastrakar','Radha Yadav','Shreyanka Patil','Renuka Singh','Arundhati Reddy'] },
      'AUS-W': { name: 'Australia Women', xi: ['Alyssa Healy (c)(wk)','Beth Mooney','Ellyse Perry','Tahlia McGrath','Ashleigh Gardner','Phoebe Litchfield','Grace Harris','Annabel Sutherland','Georgia Wareham','Megan Schutt','Alana King'] },
      'ENG-W': { name: 'England Women', xi: ['Danni Wyatt','Maia Bouchier','Nat Sciver-Brunt','Heather Knight (c)','Amy Jones (wk)','Alice Capsey','Danielle Gibson','Sophie Ecclestone','Sarah Glenn','Lauren Bell','Charlie Dean'] },
      'SA-W':  { name: 'South Africa Women', xi: ['Laura Wolvaardt (c)','Tazmin Brits','Marizanne Kapp','Anneke Bosch','Sune Luus','Chloe Tryon','Sinalo Jafta (wk)','Nadine de Klerk','Ayabonga Khaka','Nonkululeko Mlaba','Tumi Sekhukhune'] },
      'NZ-W':  { name: 'New Zealand Women', xi: ['Suzie Bates','Georgia Plimmer','Amelia Kerr','Sophie Devine (c)','Brooke Halliday','Maddy Green','Isabella Gaze (wk)','Jess Kerr','Rosemary Mair','Lea Tahuhu','Eden Carson'] }
    }
  };

  // Role & career-style T20I stats generator (deterministic per player name)
  function getPlayerProfile(name, xiIndex) {
    const clean = name.replace(/\s*\((c|wk)\)/gi, '').trim();
    const isWk = /\(wk\)/i.test(name);
    let seed = 0;
    for (let i = 0; i < clean.length; i++) seed = (seed * 31 + clean.charCodeAt(i)) % 10000;

    let role = 'Batter';
    if (isWk) role = 'Wicketkeeper-Batter';
    else if (xiIndex >= 8) role = 'Bowler';
    else if (xiIndex >= 5) role = 'All-Rounder';

    const matches = 25 + (seed % 85);

    if (role === 'Bowler') {
      const wkts = Math.round(matches * (1.05 + (seed % 35) / 100));
      const econ = (6.2 + (seed % 22) / 10).toFixed(2);
      const avg = (17.5 + (seed % 110) / 10).toFixed(1);
      const bbW = 3 + (seed % 3);
      const bbR = 12 + (seed % 24);
      return { role, grid: [
        ['Matches', matches], ['Wickets', wkts],
        ['Economy', econ], ['Bowl Avg', avg],
        ['Best Bowl', `${bbW}/${bbR}`], ['Strike Rate', (13 + (seed % 80) / 10).toFixed(1)]
      ]};
    }

    if (role === 'All-Rounder') {
      const runs = Math.round(matches * (18 + (seed % 18)));
      const sr = (128 + (seed % 280) / 10).toFixed(1);
      const wkts = Math.round(matches * (0.65 + (seed % 35) / 100));
      const econ = (7.0 + (seed % 19) / 10).toFixed(2);
      const avg = (22 + (seed % 140) / 10).toFixed(1);
      return { role, grid: [
        ['Matches', matches], ['Runs', runs],
        ['Bat SR', sr], ['Bat Avg', avg],
        ['Wickets', wkts], ['Economy', econ]
      ]};
    }

    // Batter / Wicketkeeper-Batter
    const runs = Math.round(matches * (26 + (seed % 20)));
    const avg = (28 + (seed % 210) / 10).toFixed(1);
    const sr = (126 + (seed % 320) / 10).toFixed(1);
    const hs = 68 + (seed % 58);
    const fifties = Math.max(2, Math.round(runs / 310));
    return { role, grid: [
      ['Matches', matches], ['Runs', runs],
      ['Average', avg], ['Strike Rate', sr],
      ['High Score', hs], ['50s / 100s', `${fifties} / ${seed % 4}`]
    ]};
  }

  let currentCat = 'men';
  let openTeam = null; // null = hidden by default

  function openPlayerModal(name, teamCode, xiIndex) {
    const modal = document.getElementById('playerModal');
    const pmName = document.getElementById('pmName');
    const pmRole = document.getElementById('pmRole');
    if (!modal || !pmName || !pmRole) return;

    const profile = getPlayerProfile(name, xiIndex);
    pmName.textContent = name;
    pmRole.textContent = `${teamCode} • ${currentCat === 'women' ? "Women's" : "Men's"} • ${profile.role}`;

    // Inject/update stats grid inside the modal box
    let statsBox = document.getElementById('pmStatsGrid');
    if (!statsBox) {
      statsBox = document.createElement('div');
      statsBox.id = 'pmStatsGrid';
      statsBox.style.cssText = 'display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px;';
      pmRole.insertAdjacentElement('afterend', statsBox);
    }
    statsBox.innerHTML = profile.grid.map(([label, val]) => `
      <div style="background:rgba(15,23,42,0.45); border:1px solid rgba(148,163,184,0.28); border-radius:8px; padding:8px 10px;">
        <div style="font-size:0.72rem; opacity:0.78;">${label}</div>
        <div style="font-size:0.98rem; font-weight:700; margin-top:2px;">${val}</div>
      </div>
    `).join('');

    modal.style.display = 'flex';
  }

  function renderXI(code) {
    const xiBox = document.getElementById('demoSquadCard');
    if (!xiBox) return;

    if (!code || !DEMO_TEAMS[currentCat]?.[code]) {
      xiBox.innerHTML = '';
      xiBox.style.display = 'none';
      return;
    }

    const team = DEMO_TEAMS[currentCat][code];
    xiBox.style.display = 'grid';
    xiBox.innerHTML =
      `<div style="font-size:0.78rem; opacity:0.8; margin-bottom:2px;"><b>${team.name} (${code})</b> — Playing XI (click ${code} again to hide)</div>` +
      team.xi.map((p, idx) =>
        `<button type="button" class="pill" style="margin:2px 0; cursor:pointer; text-align:left;" data-player="${p.replace(/"/g,'&quot;')}" data-idx="${idx}">${p}</button>`
      ).join('');

    xiBox.querySelectorAll('button[data-player]').forEach(btn => {
      btn.addEventListener('click', () => openPlayerModal(btn.dataset.player, code, Number(btn.dataset.idx)));
    });
  }

  function renderTeams(cat) {
    currentCat = String(cat).toLowerCase() === 'women' ? 'women' : 'men';
    openTeam = null; // collapse list when switching Men/Women
    const box = document.getElementById('teamButtonsRow');
    const teams = DEMO_TEAMS[currentCat];
    const keys = Object.keys(teams);

    if (box) {
      box.innerHTML = keys.map(code =>
        `<button type="button" class="pill" style="margin-right:6px; cursor:pointer;" data-team="${code}">${code}</button>`
      ).join('');

      box.querySelectorAll('button[data-team]').forEach(btn => {
        btn.addEventListener('click', () => {
          const code = btn.dataset.team;
          // Toggle: clicking the same team again closes it
          openTeam = (openTeam === code) ? null : code;
          renderXI(openTeam);
        });
      });
    }
    renderXI(null);
  }

  window.setTeamCategory = function (cat) {
    renderTeams(cat);
  };

  window.selectDemoTeam = function (cat, code) {
    renderTeams(cat);
    if (code && DEMO_TEAMS[currentCat]?.[code]) {
      openTeam = code;
      renderXI(code);
    }
  };

  renderTeams('men');
})();

// ===== Live Win Prob + Voice Read-Aloud + Multilingual + Pitch/Weather + Mini Ground =====
(function () {
  // 1. Pitch / Weather / Wind + Win Probability + Mini Ground Widget
  const banner = document.getElementById('demoMatchBanner');
  if (banner && !document.getElementById('aiHudBar')) {
    const hud = document.createElement('div');
    hud.id = 'aiHudBar';
    hud.style.cssText = 'display:grid; grid-template-columns:1.2fr 1fr 1fr; gap:10px; margin:10px 0;';
    hud.innerHTML = `
      <div style="background:rgba(15,23,42,0.72); border:1px solid rgba(148,163,184,0.28); border-radius:10px; padding:10px;">
        <div style="display:flex; justify-content:space-between; font-size:0.78rem; margin-bottom:4px;">
          <b>IND Win Prob: <span id="winIndPct">54%</span></b>
          <b>AUS: <span id="winAusPct">46%</span></b>
        </div>
        <div style="height:8px; background:#334155; border-radius:99px; overflow:hidden;">
          <div id="winProbFill" style="height:100%; width:54%; background:linear-gradient(90deg,#22c55e,#38bdf8); transition:width 0.4s;"></div>
        </div>
        <div id="aiTacticLine" style="font-size:0.75rem; opacity:0.85; margin-top:6px;">Balanced surface — death overs decide it.</div>
      </div>

      <div style="background:rgba(15,23,42,0.72); border:1px solid rgba(148,163,184,0.28); border-radius:10px; padding:10px; font-size:0.78rem; line-height:1.5;">
        <div><b>Pitch:</b> Hard • Batting-friendly (Avg 176)</div>
        <div><b>Weather:</b> 28°C • Clear • Humidity 52%</div>
        <div><b>Wind:</b> 14 km/h SW (crosswind aids swing)</div>
      </div>

      <div style="background:rgba(15,23,42,0.72); border:1px solid rgba(148,163,184,0.28); border-radius:10px; padding:8px; display:flex; align-items:center; gap:10px;">
        <svg id="miniGround" viewBox="0 0 100 60" style="width:92px; height:54px; flex-shrink:0;">
          <ellipse cx="50" cy="30" rx="46" ry="26" fill="#166534" stroke="#86efac" stroke-width="1.5"/>
          <rect x="46" y="18" width="8" height="24" rx="2" fill="#d6b27c"/>
          <circle id="ballDot" cx="50" cy="30" r="3" fill="#ef4444"/>
        </svg>
        <div style="font-size:0.75rem;">
          <div id="shotLabel" style="font-weight:700;">Live Field View</div>
          <div style="opacity:0.78;">Ball animates on each event</div>
        </div>
      </div>
    `;
    banner.insertAdjacentElement('afterend', hud);
    const groundBox = document.getElementById('miniGround')?.parentElement;
if (groundBox) {
  groundBox.style.cursor = 'pointer';
  groundBox.title = 'Click to replay last event';
  groundBox.addEventListener('click', () => {
    const ev = document.getElementById('demoLastEvent')?.textContent || 'FOUR!';
    const sc = document.getElementById('demoScore')?.textContent || '54/2';
    window.updateLiveExtras(sc, ev);
  });
}
  }

  // 2. Voice Read-Aloud Toggle (#2) + Language Selector (#3)
  let voiceOn = false;
  let aiLang = 'en';

  const askArea = document.querySelector('#askBtn, button[id*="ask" i]')?.parentElement;
  if (askArea && !document.getElementById('aiVoiceControls')) {
    const controls = document.createElement('div');
    controls.id = 'aiVoiceControls';
    controls.style.cssText = 'display:flex; gap:6px; align-items:center; margin-top:6px; font-size:0.75rem;';
    controls.innerHTML = `
      <select id="aiLangSelect" style="background:#0f172a; color:#fff; border:1px solid rgba(148,163,184,0.35); border-radius:6px; padding:3px 6px;">
        <option value="en">English</option>
        <option value="hi">Hinglish / Hindi</option>
        <option value="bn">Bengali</option>
      </select>
      <button type="button" id="voiceReadToggle" class="pill" style="cursor:pointer; padding:3px 8px;">🔇 Voice Off</button>
    `;
    askArea.insertAdjacentElement('afterend', controls);

    document.getElementById('aiLangSelect').addEventListener('change', (e) => { aiLang = e.target.value; });
    document.getElementById('voiceReadToggle').addEventListener('click', (e) => {
      voiceOn = !voiceOn;
      e.target.textContent = voiceOn ? '🔊 Voice On' : '🔇 Voice Off';
    });
  }

  function speakText(text) {
    if (!voiceOn || !('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = aiLang === 'hi' ? 'hi-IN' : aiLang === 'bn' ? 'bn-IN' : 'en-IN';
    u.rate = 1.05;
    window.speechSynthesis.speak(u);
  }

  // Helper to trigger win-prob + ball animation from any ball event
  window.updateLiveExtras = function (scoreText, eventText) {
    const m = String(scoreText || '').match(/(\d+)\s*\/\s*(\d+)/);
    if (m) {
      const runs = Number(m[1]), wkts = Number(m[2]);
      const ind = Math.max(12, Math.min(92, Math.round(50 + runs * 0.28 - wkts * 6.5)));
      const aus = 100 - ind;
      const indEl = document.getElementById('winIndPct');
      const ausEl = document.getElementById('winAusPct');
      const fill = document.getElementById('winProbFill');
      const tactic = document.getElementById('aiTacticLine');
      if (indEl) indEl.textContent = ind + '%';
      if (ausEl) ausEl.textContent = aus + '%';
      if (fill) fill.style.width = ind + '%';
      if (tactic) tactic.textContent = ind >= 60 ? 'IND ahead — keep rotating strike.' : ind <= 40 ? 'AUS on top — wicket pressure mounting.' : 'Even contest — next over is crucial.';
    }

    // Animate ball dot on mini field SVG
    const dot = document.getElementById('ballDot');
    const lbl = document.getElementById('shotLabel');
    if (dot && eventText) {
      const ev = eventText.toUpperCase();
      if (ev.includes('SIX')) { dot.setAttribute('cx', '92'); dot.setAttribute('cy', '14'); if (lbl) lbl.textContent = 'SIX! Deep over boundary'; }
      else if (ev.includes('FOUR')) { dot.setAttribute('cx', '12'); dot.setAttribute('cy', '40'); if (lbl) lbl.textContent = 'FOUR! Pierced the gap'; }
      else if (ev.includes('WICKET')) { dot.setAttribute('cx', '50'); dot.setAttribute('cy', '20'); if (lbl) lbl.textContent = 'WICKET! Stumps rattled'; }
      else { dot.setAttribute('cx', String(30 + Math.random() * 40)); dot.setAttribute('cy', String(20 + Math.random() * 20)); if (lbl) lbl.textContent = eventText.slice(0, 24); }
      speakText(eventText);
    }
  };
})();

// ===== Fan Chat Upgrades: Reaction Chips + Crowd Mood Badge =====
(function () {
  const chatInput = document.querySelector('input[placeholder*="chat" i], input[placeholder*="fans" i]');
  if (!chatInput || document.getElementById('fanChatReactions')) return;

  const chatRow = chatInput.parentElement;
  const chatBox = chatRow?.parentElement;

  // 1. Live Crowd Mood Badge
  if (chatBox && !document.getElementById('crowdMoodBadge')) {
    const mood = document.createElement('div');
    mood.id = 'crowdMoodBadge';
    mood.style.cssText = 'font-size:0.74rem; padding:4px 8px; margin-bottom:6px; border-radius:99px; display:inline-block; background:rgba(34,197,94,0.18); border:1px solid rgba(34,197,94,0.45); color:#86efac;';
    mood.textContent = 'Crowd Mood: HYPED 🔥';
    chatBox.insertBefore(mood, chatRow);
  }

  // 2. Quick Reaction Chips
  const bar = document.createElement('div');
  bar.id = 'fanChatReactions';
  bar.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;';
  ['🔥', 'SIX! 🚀', 'WICKET! 🎯', '😭'].forEach((label) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.style.cssText = 'cursor:pointer; font-size:0.75rem; padding:3px 9px; border-radius:99px; border:1px solid rgba(148,163,184,0.35); background:#0f172a; color:#f8fafc;';
    btn.addEventListener('click', () => {
      chatInput.value = label;
      chatInput.focus();
      const sendBtn = chatRow.querySelector('button');
      if (sendBtn) sendBtn.click();
    });
    bar.appendChild(btn);
  });
  chatRow.insertAdjacentElement('afterend', bar);

  // 3. Auto-update Crowd Mood whenever a chat message is sent
  const updateMood = (text) => {
    const badge = document.getElementById('crowdMoodBadge');
    if (!badge) return;
    const t = String(text || '').toUpperCase();
    if (t.includes('SIX') || t.includes('🔥') || t.includes('FOUR')) {
      badge.textContent = 'Crowd Mood: HYPED 🔥';
      badge.style.color = '#86efac';
    } else if (t.includes('WICKET') || t.includes('OUT') || t.includes('😭')) {
      badge.textContent = 'Crowd Mood: TENSE 😬';
      badge.style.color = '#fca5a5';
    } else {
      badge.textContent = 'Crowd Mood: BUZZING ⚡';
      badge.style.color = '#93c5fd';
    }
  };
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && chatInput.value.trim()) updateMood(chatInput.value);
  });
})();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
   navigator.serviceWorker.register('/sw.js?v=3').catch(() => {});
  });
}

(function () {
  let mode = 'login';
  const modal = document.getElementById('authModal');
  const title = document.getElementById('authTitle');
  const nameEl = document.getElementById('authName');
  const emailEl = document.getElementById('authEmail');
  const passEl = document.getElementById('authPassword');
  const errEl = document.getElementById('authError');
  const submitBtn = document.getElementById('authSubmit');
  const toggleLink = document.getElementById('authToggle');
  const closeLink = document.getElementById('authClose');
  if (!modal) return;

  const openBtn = document.createElement('button');
  openBtn.id = 'openAuthBtn';
  openBtn.type = 'button';
  openBtn.textContent = localStorage.getItem('token') ? 'Logged In ✓' : 'Login / Sign Up';
  openBtn.style.cssText = 'margin-left:auto; flex-shrink:0; padding:4px 10px; border-radius:99px; border:1px solid #38bdf8; background:rgba(56,189,248,0.15); color:#38bdf8; font-size:0.78rem; font-weight:600; cursor:pointer;';

  const target = document.getElementById('tickerStrip') || document.querySelector('header') || document.querySelector('nav');
if (target) {
  target.style.display = 'flex';
  target.style.alignItems = 'center';
  target.appendChild(openBtn);
} else {
  openBtn.style.position = 'fixed';
  openBtn.style.top = '12px';
  openBtn.style.right = '12px';
  openBtn.style.zIndex = '9998';
  document.body.appendChild(openBtn);
}

  openBtn.onclick = () => { modal.style.display = 'flex'; errEl.textContent = ''; };
  closeLink.onclick = (e) => { e.preventDefault(); modal.style.display = 'none'; };

  toggleLink.onclick = (e) => {
    e.preventDefault();
    mode = mode === 'login' ? 'signup' : 'login';
    title.textContent = mode === 'login' ? 'Log in to Krikbuzz' : 'Create Fan Account';
    submitBtn.textContent = mode === 'login' ? 'Log In' : 'Sign Up';
    toggleLink.textContent = mode === 'login' ? 'Need an account? Sign up' : 'Already have an account? Log in';
    nameEl.style.display = mode === 'signup' ? 'block' : 'none';
    errEl.textContent = '';
  };

  submitBtn.onclick = async () => {
    errEl.textContent = '';
    const body = mode === 'signup'
      ? { name: nameEl.value.trim(), email: emailEl.value.trim(), password: passEl.value }
      : { email: emailEl.value.trim(), password: passEl.value };
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) { errEl.textContent = data.error || 'Authentication failed'; return; }
      if (data.token) localStorage.setItem('token', data.token);
      if (data.user) localStorage.setItem('user', JSON.stringify(data.user));
      openBtn.textContent = 'Logged In ✓';
      modal.style.display = 'none';
      location.reload();
    } catch {
      errEl.textContent = 'Network error. Try again.';
    }
  };
})();