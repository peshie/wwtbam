// script.js - Game logic for Who Wants To Be a Millionaire (frontend only)
// Expects `QUESTION_BANK` to be defined in questions.js

// ======= Prizes and configuration =======
const PRIZES = [
    5000, 10000, 20000, 40000, 80000,
    160000, 320000, 640000, 1250000, 2500000,
    5000000, 7500000, 8500000, 9000000, 10000000
  ];
  const SAFE_LEVELS = new Set([4, 9]); // indices that are guaranteed on reaching
  
  // ======= State =======
  let sequence = [];   // chosen 15 questions (5 easy, 5 medium, 5 hard)
  let index = 0;       // current question index 0..14
  let usedFifty = false;
  let usedAudience = false;
  let guaranteedWin = 0;
  let gameOver = false;
  
  // ======= DOM nodes =======
  const levelsEl = document.getElementById('levels');
  const qIndexEl = document.getElementById('qIndex');
  const difficultyEl = document.getElementById('difficulty');
  const questionEl = document.getElementById('question');
  const choicesEl = document.getElementById('choices');
  const statusEl = document.getElementById('status');
  const currentPrizeEl = document.getElementById('currentPrize');
  const guaranteedPrizeEl = document.getElementById('guaranteedPrize');
  const fiftyBtn = document.getElementById('fiftyBtn');
  const audienceBtn = document.getElementById('audienceBtn');
  const restartBtn = document.getElementById('restartBtn');
  const quitBtn = document.getElementById('quitBtn');
  const toastEl = document.getElementById('toast');
  
  const audienceModal = document.getElementById('audienceModal');
  const audBars = document.getElementById('audBars');
  const closeAudience = document.getElementById('closeAudience');
  
  // Safeguard: QUESTION_BANK must exist
  if (typeof QUESTION_BANK === 'undefined') {
    questionEl && (questionEl.textContent = 'Error: questions not loaded (questions.js missing).');
    console.error('QUESTION_BANK is not defined - ensure questions.js is loaded before script.js');
  }
  
  // ======= Helpers =======
  const fmtNaira = n => '₦' + (typeof n === 'number' ? n.toLocaleString('en-NG') : n);
  
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  
  function pickRandom(arr, n) {
    const copy = [...arr];
    shuffle(copy);
    return copy.slice(0, n);
  }
  
  // ======= Build game sequence and ladder =======
  function buildSequence() {
    // choose 5 random from each difficulty (if available)
    const easy = (QUESTION_BANK.easy && QUESTION_BANK.easy.length >= 5)
      ? pickRandom(QUESTION_BANK.easy, 5).map(q => ({ ...q, difficulty: 'easy' }))
      : [];
    const medium = (QUESTION_BANK.medium && QUESTION_BANK.medium.length >= 5)
      ? pickRandom(QUESTION_BANK.medium, 5).map(q => ({ ...q, difficulty: 'medium' }))
      : [];
    const hard = (QUESTION_BANK.hard && QUESTION_BANK.hard.length >= 5)
      ? pickRandom(QUESTION_BANK.hard, 5).map(q => ({ ...q, difficulty: 'hard' }))
      : [];
  
    // Sequence should get harder as player progresses
    sequence = [...easy, ...medium, ...hard];
  }
  
  function buildLadder() {
    levelsEl.innerHTML = '';
    PRIZES.forEach((p, i) => {
      const li = document.createElement('li');
      li.className = 'level' + (SAFE_LEVELS.has(i) ? ' safe' : '');
      li.innerHTML = `<span>${i + 1}</span><span>${fmtNaira(p)}</span>`;
      levelsEl.appendChild(li);
    });
    updateLadder();
  }
  
  function updateLadder() {
    const items = [...levelsEl.children];
    items.forEach((li, i) => {
      li.classList.remove('active', 'passed');
      if (i < index) li.classList.add('passed');
      if (i === index) li.classList.add('active');
    });
    currentPrizeEl.textContent = fmtNaira(PRIZES[index] || PRIZES[PRIZES.length - 1]);
    guaranteedPrizeEl.textContent = fmtNaira(guaranteedWin);
  }
  
  // Simple toast
  function toast(msg, timeout = 1600) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    setTimeout(() => toastEl.classList.remove('show'), timeout);
  }
  
  // ======= Rendering & answering =======
  function clearChoices() {
    choicesEl.innerHTML = '';
  }
  
  function renderQuestion() {
    const q = sequence[index];
    if (!q) {
      questionEl.textContent = 'No question available.';
      return;
    }
  
    qIndexEl.textContent = (index + 1);
    difficultyEl.textContent = q.difficulty || 'medium';
    questionEl.textContent = q.q;
    clearChoices();
  
    const labels = ['A', 'B', 'C', 'D'];
    q.choices.forEach((text, i) => {
      const btn = document.createElement('button');
      btn.className = 'choice';
      btn.setAttribute('data-index', i);
      btn.innerHTML = `<span class="label">${labels[i]}</span><span>${text}</span>`;
      btn.addEventListener('click', () => handleAnswer(i, btn));
      choicesEl.appendChild(btn);
    });
  
    // Reset lifeline buttons per question
    fiftyBtn.disabled = usedFifty;
    audienceBtn.disabled = usedAudience;
  
    statusEl.textContent = 'Good luck!';
    updateLadder();
  }
  
  function disableAllChoices() {
    [...choicesEl.children].forEach(c => {
      c.classList.add('disabled');
      c.style.pointerEvents = 'none';
    });
  }
  
  function handleAnswer(choiceIndex, btnEl) {
    if (gameOver) return;
    const q = sequence[index];
    if (!q) return;
  
    // Prevent double clicks
    disableAllChoices();
  
    const nodes = [...choicesEl.children];
  
    // Mark selection visually
    if (choiceIndex === q.answer) {
      btnEl.classList.add('correct');
      statusEl.textContent = 'Correct!';
      // If we just hit a safe level, set guaranteedWin
      if (SAFE_LEVELS.has(index)) {
        guaranteedWin = PRIZES[index];
      }
      setTimeout(() => {
        index++;
        if (index >= sequence.length) {
          endGame(true);
        } else {
          renderQuestion();
        }
      }, 800);
    } else {
      btnEl.classList.add('wrong');
      // Reveal the correct choice
      if (nodes[q.answer]) nodes[q.answer].classList.add('correct');
      statusEl.textContent = 'Wrong answer!';
      setTimeout(() => endGame(false), 900);
    }
  }
  
  // ======= End / Walk away =======
  function endGame(won) {
    gameOver = true;
    const prize = won ? PRIZES[PRIZES.length - 1] : guaranteedWin;
    if (won) {
      statusEl.innerHTML = `🎉 You won the top prize of <b>${fmtNaira(prize)}</b>!`;
      toast('Champion! 🏆', 2000);
    } else {
      statusEl.innerHTML = `Game over. You leave with <b>${fmtNaira(prize)}</b>.`;
      toast('Better luck next time.', 1600);
    }
    // disable choices and lifelines
    [...choicesEl.children].forEach(n => n.classList.add('disabled'));
    fiftyBtn.disabled = true;
    audienceBtn.disabled = true;
  }
  
  function walkAway() {
    if (gameOver) return;
    const prize = index === 0 ? 0 : PRIZES[index - 1];
    statusEl.innerHTML = `You walked away with <b>${fmtNaira(prize)}</b>.`;
    toast('You chose to walk away.');
    gameOver = true;
    [...choicesEl.children].forEach(n => n.classList.add('disabled'));
    fiftyBtn.disabled = true;
    audienceBtn.disabled = true;
  }
  
  // ======= Lifelines =======
  function lifelineFifty() {
    if (usedFifty || gameOver) return;
    const q = sequence[index];
    if (!q) return;
    const wrongs = [0, 1, 2, 3].filter(i => i !== q.answer);
    shuffle(wrongs);
    const toHide = wrongs.slice(0, 2);
    const nodes = [...choicesEl.children];
    toHide.forEach(i => {
      if (nodes[i]) {
        nodes[i].classList.add('disabled');
        nodes[i].style.opacity = '.45';
        nodes[i].style.pointerEvents = 'none';
      }
    });
    usedFifty = true;
    fiftyBtn.disabled = true;
    toast('50/50 used. Two wrong options removed.');
  }
  
  function lifelineAudience() {
    if (usedAudience || gameOver) return;
    const q = sequence[index];
    if (!q) return;
    usedAudience = true;
    audienceBtn.disabled = true;
  
    // base correct percentage by difficulty
    const base = q.difficulty === 'easy' ? 0.70 : q.difficulty === 'medium' ? 0.55 : 0.40;
    const correctPct = Math.max(0.35, Math.min(0.85, base + (Math.random() * 0.15 - 0.05)));
    let remaining = 1 - correctPct;
  
    const others = [0, 1, 2, 3].filter(i => i !== q.answer);
    const randomParts = [Math.random(), Math.random(), Math.random()];
    const sum = randomParts.reduce((a, b) => a + b, 0);
    const pcts = randomParts.map(x => remaining * x / sum);
  
    const result = [0, 0, 0, 0];
    result[q.answer] = correctPct;
    others.forEach((idx, i) => result[idx] = pcts[i]);
  
    showAudience(result);
  }
  
  function showAudience(fractions) {
    audBars.innerHTML = '';
    const labels = ['A', 'B', 'C', 'D'];
    fractions.forEach((f, i) => {
      const pct = Math.round(f * 100);
      const wrap = document.createElement('div');
      wrap.className = 'bar';
      const inner = document.createElement('div');
      inner.className = 'bar-inner';
      // set width; ensure minimal visibility
      inner.style.width = Math.max(6, pct) + '%';
      inner.textContent = `${labels[i]} – ${pct}%`;
      wrap.appendChild(inner);
      audBars.appendChild(wrap);
    });
    audienceModal.classList.add('open');
  }
  
  // Close audience on background click
  audienceModal && audienceModal.addEventListener('click', (e) => {
    if (e.target === audienceModal) audienceModal.classList.remove('open');
  });
  closeAudience && closeAudience.addEventListener('click', () => audienceModal.classList.remove('open'));
  
  // ======= Init & events =======
  function reset() {
    usedFifty = false;
    usedAudience = false;
    guaranteedWin = 0;
    gameOver = false;
    index = 0;
    buildSequence();
    buildLadder();
    renderQuestion();
  }
  
  fiftyBtn && fiftyBtn.addEventListener('click', lifelineFifty);
  audienceBtn && audienceBtn.addEventListener('click', lifelineAudience);
  restartBtn && restartBtn.addEventListener('click', reset);
  quitBtn && quitBtn.addEventListener('click', walkAway);
  
  // initialize on load
  reset();
  