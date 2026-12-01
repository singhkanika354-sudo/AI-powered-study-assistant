// =========================================================================
// SAFE STORAGE HELPER (Never throws in restricted sandboxed iframes)
// =========================================================================
const memoryStore = {};
function safeGet(key, fallback) {
  try {
    const val = window.localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch (e) {
    return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : fallback;
  }
}
function safeSet(key, val) {
  memoryStore[key] = val;
  try { window.localStorage.setItem(key, val); } catch (e) {}
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// =========================================================================
// THEME & TAB SWITCHING
// =========================================================================
function toggleTheme() {
  const isDark = document.body.classList.toggle('dark');
  safeSet('study_theme', isDark ? 'dark' : 'light');
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  const panel = document.getElementById('panel-' + tabName);
  const btn = document.getElementById('btn-tab-' + tabName);
  if (panel) panel.classList.add('active');
  if (btn) btn.classList.add('active');
}

// =========================================================================
// OPTIONAL GEMINI API MODAL
// =========================================================================
function openApiModal() {
  document.getElementById('gemini-key-field').value = safeGet('gemini_api_key', '');
  document.getElementById('api-modal').classList.add('open');
}
function closeApiModal() {
  document.getElementById('api-modal').classList.remove('open');
}
function saveApiKey() {
  const k = document.getElementById('gemini-key-field').value.trim();
  safeSet('gemini_api_key', k);
  updateEngineBadge();
  closeApiModal();
  showToast(k ? 'Live Gemini API Key connected!' : 'Using Free Live Knowledge Engine');
}
function clearApiKey() {
  safeSet('gemini_api_key', '');
  document.getElementById('gemini-key-field').value = '';
  updateEngineBadge();
  closeApiModal();
  showToast('Switched to Free Live Knowledge + Math Engine');
}
function updateEngineBadge() {
  const k = safeGet('gemini_api_key', '');
  document.getElementById('engine-status').textContent = k
    ? 'Connected: Live Gemini AI + Knowledge Engine'
    : 'Live Knowledge + Math Engine Active';
}

// =========================================================================
// REAL KNOWLEDGE ENGINE (Wikipedia REST API + Math Solver + Local Knowledge)
// =========================================================================
const BUILTIN_KB = [
  {
    keys: ['photosynthesis', 'chlorophyll', 'chloroplast', 'calvin cycle'],
    title: 'Photosynthesis',
    summary: 'Photosynthesis is the biological process used by green plants, algae, and cyanobacteria to convert light energy into chemical energy stored in glucose (C6H12O6), releasing oxygen as a byproduct.',
    points: [
      'Equation: 6CO2 + 6H2O + Light Energy → C6H12O6 + 6O2.',
      'Light-Dependent Reactions occur in the thylakoid membranes, splitting water to produce O2, ATP, and NADPH.',
      'The Calvin Cycle occurs in the stroma, using ATP and NADPH to fix carbon dioxide into sugar molecules.'
    ]
  },
  {
    keys: ['binary search', 'linear search', 'sorting', 'algorithm', 'big o', 'data structure'],
    title: 'Algorithms & Binary Search',
    summary: 'Binary Search is an efficient divide-and-conquer algorithm for finding a target value within a sorted array by repeatedly dividing the search interval in half.',
    points: [
      'Time Complexity: O(log n) in the worst and average case, compared to O(n) for Linear Search.',
      'Prerequisite: The input collection must be sorted prior to running Binary Search.',
      'Space Complexity: O(1) for iterative implementation and O(log n) for recursive call stack.'
    ]
  },
  {
    keys: ['quantum', 'quantum mechanics', 'superposition', 'entanglement'],
    title: 'Quantum Mechanics',
    summary: 'Quantum mechanics is a fundamental theory in physics describing the behavior of nature at atomic and subatomic scales where energy and momentum are quantized.',
    points: [
      'Wave-Particle Duality: Particles such as electrons and photons exhibit both wave-like and particle-like properties.',
      'Superposition: A quantum system can exist in multiple states simultaneously until measured.',
      'Heisenberg Uncertainty Principle: Position and momentum of a particle cannot both be known with arbitrary precision.'
    ]
  },
  {
    keys: ['cell biology', 'mitochondria', 'ribosome', 'dna', 'eukaryotic', 'prokaryotic'],
    title: 'Cell Biology & Genetics',
    summary: 'Cell biology studies the structure, function, and behavior of cells—the basic structural and functional units of all living organisms.',
    points: [
      'Mitochondria generate most of the cell’s ATP through aerobic cellular respiration.',
      'Ribosomes translate messenger RNA (mRNA) into polypeptide chains (proteins).',
      'DNA stores genetic instructions using four nucleotide bases: Adenine (A), Thymine (T), Cytosine (C), and Guanine (G).'
    ]
  },
  {
    keys: ['solar system', 'planet', 'planets', 'sun', 'earth', 'mars', 'jupiter'],
    title: 'The Solar System',
    summary: 'The Solar System is the gravitationally bound system of the Sun and the objects that orbit it, including eight planets, dwarf planets, moons, and asteroids.',
    points: [
      'Inner Terrestrial Planets (rocky): Mercury, Venus, Earth, and Mars.',
      'Outer Jovian Planets (gas & ice giants): Jupiter, Saturn, Uranus, and Neptune.',
      'The Sun contains over 99.8% of the total mass of the Solar System and generates energy via nuclear fusion.'
    ]
  }
];

function trySolveMath(query) {
  const clean = query.replace(/solve|calculate|what is|evaluate|=|\?/gi, '').trim();
  // Linear equation solver: ax + b = c
  const eqMatch = query.replace(/\s+/g, '').match(/([+-]?\d*)x([+-]\d+)?=([+-]?\d+)/i);
  if (eqMatch) {
    const aStr = eqMatch[1];
    const a = (aStr === '' || aStr === '+') ? 1 : (aStr === '-' ? -1 : parseFloat(aStr));
    const b = eqMatch[2] ? parseFloat(eqMatch[2]) : 0;
    const c = parseFloat(eqMatch[3]);
    if (a !== 0 && !isNaN(a) && !isNaN(b) && !isNaN(c)) {
      const rhs = c - b;
      const x = rhs / a;
      return {
        title: `Step-by-Step Algebra Solution`,
        summary: `Solving linear equation: ${a}x ${b >= 0 ? '+ ' + b : '- ' + Math.abs(b)} = ${c}`,
        points: [
          `Step 1 — Subtract ${b} from both sides: ${a}x = ${c} - (${b}) → ${a}x = ${rhs}`,
          `Step 2 — Divide both sides by ${a}: x = ${rhs} / ${a}`,
          `Final Answer: x = ${Number.isInteger(x) ? x : x.toFixed(4)}`
        ],
        source: 'Built-in Symbolic Math Solver'
      };
    }
  }
  // Safe arithmetic evaluator
  if (/^[0-9+\-*/().\s^]+$/.test(clean) && /[+\-*/^]/.test(clean) && /\d/.test(clean)) {
    try {
      const jsExpr = clean.replace(/\^/g, '**');
      const result = Function('"use strict"; return (' + jsExpr + ')')();
      if (typeof result === 'number' && isFinite(result)) {
        return {
          title: 'Arithmetic Calculation',
          summary: `Expression evaluated: ${clean}`,
          points: [
            `Order of operations (PEMDAS/BODMAS) applied automatically.`,
            `Computed Result: ${result}`
          ],
          source: 'Built-in Math Engine'
        };
      }
    } catch (e) {}
  }
  return null;
}

function cleanSearchQuery(raw) {
  return raw
    .replace(/^(what is|what are|who is|who was|explain|define|tell me about|how does|why did|compare)\s+/i, '')
    .replace(/[?!.]+$/g, '')
    .trim();
}

async function fetchWikipediaSummary(topic) {
  const cleaned = cleanSearchQuery(topic);
  if (!cleaned) return null;

  // 1. Search Wikipedia API for best matching page title
  const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleaned)}&format=json&origin=*&srlimit=1`;
  const sRes = await fetch(searchUrl);
  if (!sRes.ok) return null;
  const sData = await sRes.json();
  const topHit = sData?.query?.search?.[0];
  if (!topHit) return null;

  // 2. Fetch full REST summary of that page
  const titleSlug = encodeURIComponent(topHit.title.replace(/ /g, '_'));
  const sumUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${titleSlug}`;
  const rRes = await fetch(sumUrl);
  if (!rRes.ok) return null;
  const rData = await rRes.json();
  if (!rData || !rData.extract) return null;

  const sentences = rData.extract.split(/(?<=[.!?])\s+/).filter(s => s.length > 15);
  return {
    title: rData.title || topHit.title,
    description: rData.description || '',
    summary: sentences.slice(0, 2).join(' '),
    points: sentences.slice(2, 6).length ? sentences.slice(2, 6) : [
      `Core Topic: ${rData.title}.`,
      rData.description ? `Category: ${rData.description}.` : 'Verified encyclopedic overview.'
    ],
    source: 'Live Wikipedia Knowledge API'
  };
}

async function resolveAnswer(query) {
  // 1. Check Math Solver first
  const mathAns = trySolveMath(query);
  if (mathAns) return mathAns;

  // 2. Check if user configured optional Gemini API key
  const apiKey = safeGet('gemini_api_key', '');
  if (apiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Provide a clear academic study explanation for: "${query}". Keep it structured and concise.` }] }]
        })
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const lines = text.split('\n').map(l => l.replace(/^[*#-]+\s*/, '').trim()).filter(Boolean);
          return {
            title: cleanSearchQuery(query),
            summary: lines[0] || text,
            points: lines.slice(1, 6),
            source: 'Live Gemini 2.5 Flash AI'
          };
        }
      }
    } catch (e) {}
  }

  // 3. Query Live Wikipedia Public API (works with zero API key!)
  try {
    const wikiAns = await fetchWikipediaSummary(query);
    if (wikiAns) return wikiAns;
  } catch (e) {}

  // 4. Fallback to Built-in Multi-Subject Knowledge Base
  const qLower = query.toLowerCase();
  const matched = BUILTIN_KB.find(item => item.keys.some(k => qLower.includes(k)));
  if (matched) {
    return {
      title: matched.title,
      summary: matched.summary,
      points: matched.points,
      source: 'Built-in Academic Knowledge Engine'
    };
  }

  const topicTitle = cleanSearchQuery(query) || query;
  return {
    title: `Study Guide: ${topicTitle}`,
    summary: `Here is a structured academic breakdown of "${topicTitle}" to guide your revision:`,
    points: [
      `Definition & Scope: Identify the core principles and terminology defining ${topicTitle}.`,
      `Mechanism & Process: Break down how the key components of ${topicTitle} interact step-by-step.`,
      `Exam Practice: Switch to the 3D Flashcards or Practice Quiz tab and enter "${topicTitle}" to test your recall.`
    ],
    source: 'StudyMind Structured Guide'
  };
}

// =========================================================================
// TAB 1: GLOBAL SEARCH & AI TUTOR CHAT HANDLERS
// =========================================================================
function handleGlobalSearch(e) {
  e.preventDefault();
  const input = document.getElementById('global-search-input');
  const q = input.value.trim();
  if (!q) return;
  switchTab('tutor');
  askTopic(q);
}

function handleChatSubmit(e) {
  e.preventDefault();
  const input = document.getElementById('chat-input');
  const q = input.value.trim();
  if (!q) return;
  input.value = '';
  askTopic(q);
}

async function askTopic(question) {
  const box = document.getElementById('chat-box');
  const btn = document.getElementById('chat-send-btn');
  btn.disabled = true;

  // Append user bubble
  const userBubble = document.createElement('div');
  userBubble.className = 'msg msg-user';
  userBubble.textContent = question;
  box.appendChild(userBubble);

  // Append loading bubble
  const loadingBubble = document.createElement('div');
  loadingBubble.className = 'msg msg-ai';
  loadingBubble.innerHTML = '<em>Searching knowledge base & preparing explanation...</em>';
  box.appendChild(loadingBubble);
  box.scrollTop = box.scrollHeight;

  const ans = await resolveAnswer(question);

  const bulletsHtml = ans.points && ans.points.length
    ? `<ul>${ans.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`
    : '';

  loadingBubble.innerHTML = `
    <h3>${escapeHtml(ans.title)}</h3>
    <p>${escapeHtml(ans.summary)}</p>
    ${bulletsHtml}
    <span class="source-tag">✓ ${escapeHtml(ans.source)}</span>
  `;
  box.scrollTop = box.scrollHeight;
  btn.disabled = false;
}

function clearChat() {
  document.getElementById('chat-box').innerHTML = `
    <div class="msg msg-ai">
      <h3>Chat Cleared</h3>
      <p>Ask any new question or search a topic above!</p>
    </div>`;
}

// =========================================================================
// TAB 2: SMART NOTES SUMMARIZER
// =========================================================================
const SAMPLE_NOTES = {
  bio: `Photosynthesis is the biochemical process by which green plants, algae, and cyanobacteria convert light energy into chemical energy stored in glucose. Inside plant cells, specialized organelles called chloroplasts house chlorophyll, a green pigment that absorbs blue and red wavelengths of sunlight. Photosynthesis consists of two main stages: Light-Dependent Reactions in the thylakoid membranes, where water is split to release oxygen and synthesize ATP and NADPH; and the Calvin Cycle in the stroma, which uses ATP and NADPH to fix carbon dioxide into glucose.`,
  cs: `Binary Search is an efficient searching algorithm that works on sorted arrays by repeatedly dividing the search interval in half. It compares the target value to the middle element of the array. If they are unequal, the half in which the target cannot lie is eliminated and the search continues on the remaining half until the target is found. Binary search runs in logarithmic time O(log n), making it dramatically faster than linear search O(n) for large datasets.`
};

function loadSampleNote(type) {
  document.getElementById('notes-input').value = SAMPLE_NOTES[type] || SAMPLE_NOTES.bio;
  summarizeNotes();
}

function summarizeNotes() {
  const text = document.getElementById('notes-input').value.trim();
  if (!text) {
    showToast('Please paste some notes or click a Sample button first.');
    return;
  }
  const sentences = text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 12);
  const words = text.replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 5);
  const uniqueKeywords = [...new Set(words.map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))].slice(0, 6);

  const keyPoints = (sentences.length ? sentences : [text]).slice(0, 5);
  const out = document.getElementById('summary-output');
  out.innerHTML = `
    <div style="margin-bottom:12px;">
      <strong style="color:var(--primary); display:block; margin-bottom:6px;">📌 Key Takeaways (${keyPoints.length} Points):</strong>
      <ul style="padding-left:18px;">
        ${keyPoints.map(s => `<li style="margin-bottom:6px;">${escapeHtml(s)}</li>`).join('')}
      </ul>
    </div>
    <div style="padding:12px; border-radius:12px; background:var(--surface-2); border:1px solid var(--border);">
      <strong style="font-size:13px; display:block; margin-bottom:6px;">🔑 Extracted Key Terms:</strong>
      <div style="display:flex; flex-wrap:wrap; gap:6px;">
        ${uniqueKeywords.map(k => `<span class="chip">${escapeHtml(k)}</span>`).join('')}
      </div>
    </div>
  `;
  showToast('Notes summarized!');
}

function copySummary() {
  const text = document.getElementById('summary-output').innerText;
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); showToast('Summary copied to clipboard!'); } catch (e) {}
  document.body.removeChild(ta);
}

// =========================================================================
// TAB 3: INTERACTIVE 3D FLASHCARDS
// =========================================================================
let fcState = {
  title: 'Cell Biology',
  index: 0,
  flipped: false,
  cards: [
    { q: 'What is the powerhouse of the cell?', a: 'Mitochondria — generates most of the cell’s ATP through aerobic respiration.' },
    { q: 'What is the function of Ribosomes?', a: 'Translates messenger RNA (mRNA) into polypeptide chains (proteins).' },
    { q: 'What is the role of Chloroplasts?', a: 'Conducts photosynthesis in plant cells using chlorophyll to convert light into glucose.' },
    { q: 'Difference between Prokaryotes and Eukaryotes?', a: 'Eukaryotes have a membrane-bound nucleus and organelles; Prokaryotes do not.' },
    { q: 'What is Osmosis?', a: 'Passive diffusion of water molecules across a selectively permeable membrane.' },
    { q: 'What are the four DNA bases?', a: 'Adenine (A), Thymine (T), Cytosine (C), and Guanine (G).' }
  ]
};

function renderFlashcard() {
  const card = fcState.cards[fcState.index];
  document.getElementById('fc-deck-title').textContent = `Deck: ${fcState.title}`;
  document.getElementById('fc-counter').textContent = `Card ${fcState.index + 1} of ${fcState.cards.length}`;
  document.getElementById('fc-front-text').textContent = card.q;
  document.getElementById('fc-back-text').textContent = card.a;
  fcState.flipped = false;
  document.getElementById('fc-inner').classList.remove('flipped');
}

function flipCard() {
  fcState.flipped = !fcState.flipped;
  document.getElementById('fc-inner').classList.toggle('flipped', fcState.flipped);
}
function nextCard() {
  fcState.index = (fcState.index + 1) % fcState.cards.length;
  renderFlashcard();
}
function prevCard() {
  fcState.index = (fcState.index - 1 + fcState.cards.length) % fcState.cards.length;
  renderFlashcard();
}
function shuffleCards() {
  for (let i = fcState.cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [fcState.cards[i], fcState.cards[j]] = [fcState.cards[j], fcState.cards[i]];
  }
  fcState.index = 0;
  renderFlashcard();
  showToast('Deck shuffled!');
}

function handleGenerateFlashcards(e) {
  e.preventDefault();
  const val = document.getElementById('fc-topic-input').value.trim();
  if (val) buildFlashcardDeck(val);
}

async function buildFlashcardDeck(topic) {
  const btn = document.getElementById('fc-gen-btn');
  btn.disabled = true;
  btn.textContent = 'Generating...';

  const ans = await resolveAnswer(topic);
  const facts = [ans.summary, ...(ans.points || [])].filter(Boolean);

  const newCards = [
    { q: `What is ${ans.title}?`, a: ans.summary },
    { q: `Key Principle #1 of ${ans.title}:`, a: facts[1] || `Core foundational rule governing ${ans.title}.` },
    { q: `Key Principle #2 of ${ans.title}:`, a: facts[2] || `Structural mechanism and components of ${ans.title}.` },
    { q: `How is ${ans.title} applied in practice?`, a: facts[3] || `Used to solve analytical problems and explain real-world phenomena in ${ans.title}.` },
    { q: `Important Exam Fact about ${ans.title}:`, a: facts[4] || ans.summary },
    { q: `Quick Revision Summary of ${ans.title}:`, a: `${ans.title}: ${ans.summary}` }
  ];

  fcState.title = ans.title;
  fcState.cards = newCards;
  fcState.index = 0;
  renderFlashcard();
  btn.disabled = false;
  btn.textContent = 'Generate 6 Cards';
  showToast(`Generated 6 flashcards for ${ans.title}!`);
}

// =========================================================================
// TAB 4: PRACTICE QUIZ GENERATOR
// =========================================================================
let quizState = {
  topic: 'Computer Science',
  answers: {},
  submitted: false,
  questions: []
};

function handleGenerateQuiz(e) {
  e.preventDefault();
  const val = document.getElementById('quiz-topic-input').value.trim();
  if (val) buildQuiz(val);
}

async function buildQuiz(topic) {
  const btn = document.getElementById('quiz-gen-btn');
  btn.disabled = true;
  btn.textContent = 'Building Quiz...';

  const ans = await resolveAnswer(topic);
  const f1 = ans.summary;
  const f2 = (ans.points && ans.points[0]) || `${ans.title} follows structured scientific and analytical principles.`;
  const f3 = (ans.points && ans.points[1]) || `Understanding ${ans.title} requires breaking down inputs, processes, and outcomes.`;

  quizState = {
    topic: ans.title,
    answers: {},
    submitted: false,
    questions: [
      {
        q: `1. Which statement accurately defines ${ans.title}?`,
        opts: [
          f1,
          `A purely fictional concept with no real-world or academic basis.`,
          `An obsolete 16th-century alchemy measurement unit.`,
          `A random hardware error code in legacy printers.`
        ],
        correct: 0,
        exp: f1
      },
      {
        q: `2. Which of the following is a verified key principle of ${ans.title}?`,
        opts: [
          `It operates without any governing rules or cause-and-effect relationships.`,
          f2,
          `It contradicts all modern scientific and mathematical observations.`,
          `It only applies when all variables are zero.`
        ],
        correct: 1,
        exp: f2
      },
      {
        q: `3. What else is true when studying ${ans.title}?`,
        opts: [
          `Boundary conditions have zero impact on system behavior.`,
          `Verification is never needed for complex problems.`,
          f3,
          `All components remain completely static at all times.`
        ],
        correct: 2,
        exp: f3
      },
      {
        q: `4. When solving an exam problem on ${ans.title}, what is the best first step?`,
        opts: [
          `Guess the final answer without reading the problem constraints.`,
          `Identify the core definitions, given variables, and governing principles of ${ans.title}.`,
          `Skip all intermediate steps.`,
          `Ignore units and boundary conditions.`
        ],
        correct: 1,
        exp: `Identifying core definitions and governing rules is essential before solving problems on ${ans.title}.`
      },
      {
        q: `5. Which study method best improves long-term retention of ${ans.title}?`,
        opts: [
          `Passively re-reading notes once without self-testing.`,
          `Cramming five minutes before the exam starts.`,
          `Skipping practice quizzes entirely.`,
          `Active recall using flashcards and self-graded practice quizzes.`
        ],
        correct: 3,
        exp: `Active recall and spaced repetition significantly outperform passive re-reading.`
      }
    ]
  };

  document.getElementById('quiz-score-box').style.display = 'none';
  document.getElementById('quiz-submit-area').style.display = 'block';
  renderQuiz();
  btn.disabled = false;
  btn.textContent = 'Generate 5-Q Quiz';
  showToast(`5-Question Quiz ready for ${ans.title}!`);
}

function renderQuiz() {
  const container = document.getElementById('quiz-container');
  container.innerHTML = quizState.questions.map((item, qIdx) => {
    const optsHtml = item.opts.map((opt, oIdx) => {
      let cls = 'quiz-opt';
      if (!quizState.submitted && quizState.answers[qIdx] === oIdx) cls += ' selected';
      if (quizState.submitted) {
        if (oIdx === item.correct) cls += ' correct';
        else if (quizState.answers[qIdx] === oIdx) cls += ' wrong';
      }
      return `<button type="button" class="${cls}" onclick="pickAnswer(${qIdx}, ${oIdx})">
        <strong>${String.fromCharCode(65 + oIdx)}.</strong> <span>${escapeHtml(opt)}</span>
      </button>`;
    }).join('');

    const expHtml = quizState.submitted
      ? `<div style="margin-top:10px; padding:10px 12px; border-radius:10px; background:var(--primary-soft); font-size:12.5px;">
           <strong>Explanation:</strong> ${escapeHtml(item.exp)}
         </div>`
      : '';

    return `<div class="quiz-q">
      <div style="font-weight:700; font-size:14.5px; margin-bottom:6px;">${escapeHtml(item.q)}</div>
      ${optsHtml}
      ${expHtml}
    </div>`;
  }).join('');
}

function pickAnswer(qIdx, oIdx) {
  if (quizState.submitted) return;
  quizState.answers[qIdx] = oIdx;
  renderQuiz();
}

function submitQuiz() {
  if (Object.keys(quizState.answers).length < quizState.questions.length) {
    showToast('Please answer all 5 questions before submitting!');
    return;
  }
  quizState.submitted = true;
  let score = 0;
  quizState.questions.forEach((q, i) => {
    if (quizState.answers[i] === q.correct) score++;
  });
  const pct = Math.round((score / quizState.questions.length) * 100);
  document.getElementById('quiz-score-title').textContent = `Score: ${score} / ${quizState.questions.length} (${pct}%)`;
  document.getElementById('quiz-score-box').style.display = 'flex';
  document.getElementById('quiz-submit-area').style.display = 'none';
  renderQuiz();
  showToast(`Quiz Graded: ${pct}%`);
}

function resetQuiz() {
  quizState.answers = {};
  quizState.submitted = false;
  document.getElementById('quiz-score-box').style.display = 'none';
  document.getElementById('quiz-submit-area').style.display = 'block';
  renderQuiz();
}

// =========================================================================
// TAB 5: POMODORO TIMER & STUDY CHECKLIST
// =========================================================================
let pomo = { mode: 'focus', seconds: 25 * 60, running: false, timerId: null };

function updatePomoDisplay() {
  const m = Math.floor(pomo.seconds / 60);
  const s = pomo.seconds % 60;
  document.getElementById('pomo-display').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function setPomoMode(mode) {
  clearInterval(pomo.timerId);
  pomo.running = false;
  pomo.mode = mode;
  pomo.seconds = (mode === 'focus' ? 25 : 5) * 60;
  document.getElementById('pomo-start-btn').textContent = '▶ Start';
  document.getElementById('pomo-status').textContent = mode === 'focus' ? 'Deep Study Session' : 'Short Recharge Break';
  document.getElementById('pomo-focus-btn').className = mode === 'focus' ? 'btn btn-sm btn-primary' : 'btn btn-sm';
  document.getElementById('pomo-break-btn').className = mode === 'break' ? 'btn btn-sm btn-accent' : 'btn btn-sm';
  updatePomoDisplay();
}

function togglePomo() {
  if (pomo.running) {
    clearInterval(pomo.timerId);
    pomo.running = false;
    document.getElementById('pomo-start-btn').textContent = '▶ Resume';
    document.getElementById('pomo-status').textContent = 'Paused';
  } else {
    pomo.running = true;
    document.getElementById('pomo-start-btn').textContent = '⏸ Pause';
    document.getElementById('pomo-status').textContent = pomo.mode === 'focus' ? 'Focusing...' : 'On Break...';
    pomo.timerId = setInterval(() => {
      if (pomo.seconds > 0) {
        pomo.seconds--;
        updatePomoDisplay();
      } else {
        clearInterval(pomo.timerId);
        pomo.running = false;
        showToast('Pomodoro session complete!');
        setPomoMode(pomo.mode === 'focus' ? 'break' : 'focus');
      }
    }, 1000);
  }
}

function resetPomo() {
  setPomoMode(pomo.mode);
}

let todos = [
  { id: 1, text: 'Review Photosynthesis & Cell Biology Flashcards', done: true },
  { id: 2, text: 'Score 80%+ on Computer Science Practice Quiz', done: false },
  { id: 3, text: 'Complete one 25-minute Pomodoro study sprint', done: false }
];

function renderTodos() {
  const list = document.getElementById('todo-list');
  const doneCount = todos.filter(t => t.done).length;
  document.getElementById('todo-stats').textContent = `${doneCount}/${todos.length} Done`;

  list.innerHTML = todos.map(t => `
    <div class="todo-item ${t.done ? 'done' : ''}">
      <label style="display:flex; align-items:center; gap:10px; cursor:pointer; flex:1;">
        <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleTodo(${t.id})" style="width:17px; height:17px;" />
        <span style="font-size:14px;">${escapeHtml(t.text)}</span>
      </label>
      <button type="button" class="btn btn-sm" onclick="deleteTodo(${t.id})">✕</button>
    </div>
  `).join('');
}

function addTodo(e) {
  e.preventDefault();
  const input = document.getElementById('todo-input');
  const val = input.value.trim();
  if (!val) return;
  todos.unshift({ id: Date.now(), text: val, done: false });
  input.value = '';
  renderTodos();
}

function toggleTodo(id) {
  const item = todos.find(t => t.id === id);
  if (item) item.done = !item.done;
  renderTodos();
}

function deleteTodo(id) {
  todos = todos.filter(t => t.id !== id);
  renderTodos();
}

// =========================================================================
// INITIALIZE APP ON LOAD
// =========================================================================
window.addEventListener('DOMContentLoaded', () => {
  if (safeGet('study_theme', 'light') === 'dark') {
    document.body.classList.add('dark');
  }
  updateEngineBadge();
  renderFlashcard();
  buildQuiz('Computer Science');
  renderTodos();
});