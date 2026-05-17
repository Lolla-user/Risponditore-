
'use strict';

let sede = 'viterbo', stars = 5, currentReply = '', isOnline = navigator.onLine;

// ── ONLINE/OFFLINE ──────────────────────────────────────────────────────────
function updateOnlineStatus() {
  isOnline = navigator.onLine;
  document.getElementById('offline-banner').classList.toggle('visible', !isOnline);
}
window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);
updateOnlineStatus();

// ── SERVICE WORKER ──────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// ── API KEY MANAGEMENT ──────────────────────────────────────────────────────
function getApiKey() { return localStorage.getItem('lolla_gemini_key') || ''; }

function showApiScreen() {
  document.getElementById('apikey-screen').style.display = 'flex';
  document.getElementById('main-content').classList.remove('visible');
  document.getElementById('main-footer').style.display = 'none';
  document.getElementById('apikey-input').value = getApiKey();
}

function showMainScreen() {
  document.getElementById('apikey-screen').style.display = 'none';
  document.getElementById('main-content').classList.add('visible');
  document.getElementById('main-footer').style.display = 'block';
}

function saveApiKey() {
  const key = document.getElementById('apikey-input').value.trim();
  const err = document.getElementById('apikey-error');
  if (!key || key.length < 20) { err.classList.add('visible'); return; }
  err.classList.remove('visible');
  localStorage.setItem('lolla_gemini_key', key);
  showMainScreen();
}

// All'avvio
if (getApiKey()) { showMainScreen(); } else { showApiScreen(); }

// ── UI ──────────────────────────────────────────────────────────────────────
function setSede(s) {
  sede = s;
  document.getElementById('btn-viterbo').classList.toggle('active', s === 'viterbo');
  document.getElementById('btn-bolsena').classList.toggle('active', s === 'bolsena');
}

function setStars(n) {
  stars = n;
  for (let i = 1; i <= 5; i++) document.getElementById('s' + i).classList.toggle('active', i <= n);
}

// ── COPIA (Android 11+) ─────────────────────────────────────────────────────
async function copyReply() {
  if (!currentReply) return;
  const btn = document.getElementById('copy-btn');
  const done = () => {
    btn.textContent = 'Copiato ✓';
    btn.classList.add('copied');
    setTimeout(() => { btn.textContent = 'Copia'; btn.classList.remove('copied'); }, 2400);
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(currentReply);
    } else {
      const ta = document.createElement('textarea');
      ta.value = currentReply;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.focus(); ta.setSelectionRange(0, ta.value.length);
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    done();
  } catch(e) { done(); }
}

// ── GENERA RISPOSTA con Gemini ──────────────────────────────────────────────
async function generateReply() {
  const reviewText = document.getElementById('review-input').value.trim();
  if (!reviewText) { document.getElementById('review-input').focus(); return; }
  if (!isOnline) { alert('Connessione assente. Collegati a internet e riprova.'); return; }

  const apiKey = getApiKey();
  if (!apiKey) { showApiScreen(); return; }

  const reviewerName = document.getElementById('reviewer-name').value.trim();
  const btn = document.getElementById('gen-btn');
  const loading = document.getElementById('loading');
  const resultCard = document.getElementById('result-card');

  btn.disabled = true;
  loading.classList.add('visible');
  resultCard.classList.remove('visible');

  const sedeInfo = sede === 'viterbo'
    ? 'Via Carlo Cattaneo 46/O, Viterbo (nel cuore della Tuscia, sede principale con laboratorio e spazio esterno)'
    : 'Corso della Repubblica 59, Bolsena (sul lago di Bolsena, a pochi passi dalla Basilica di S. Cristina)';

  const nameInstruction = reviewerName
    ? `La risposta DEVE iniziare esattamente con: "Grazie ${reviewerName},"`
    : 'Se il nome del recensore è ricavabile dalla recensione usalo nella forma "Grazie [Nome Cognome],", altrimenti inizia con "Grazie per la tua recensione,"';

  const toneNote = stars <= 2
    ? "Tono empatico, mai difensivo. Ringrazia per il feedback onesto, spiega con semplicità la filosofia artigianale — ingredienti veri, nessun preparato industriale, sapori che rispecchiano la materia prima — e lascia aperta la porta a una nuova visita."
    : stars === 3
    ? "Tono cordiale e diretto. Valorizza i punti positivi citati e spiega in modo naturale la cura dietro ogni scelta di ingrediente o lavorazione, senza difenderti."
    : "Tono caldo e genuino. Aggancia uno o due dettagli specifici della recensione, racconta brevemente la cura o la storia dietro il gusto o l'esperienza citata, valorizza la stagionalità e il legame col territorio della Tuscia quando pertinente.";

  const prompt = `Sei il team di Lolla Gelato, gelateria artigianale a Viterbo e Bolsena, nella Tuscia laziale. Rispondi alle recensioni Google con voce umana, calda e autentica.

FILOSOFIA (il cuore di ogni risposta):
- Nessun semilavorato industriale, nessun colorante, nessuna scorciatoia
- Ingredienti selezionati, spesso biologici, preferibilmente del territorio della Tuscia
- Tutto rigorosamente senza glutine (certificazione AIC), molte opzioni senza lattosio
- La stagionalità è un valore: i gusti cambiano con le stagioni e la disponibilità delle materie prime
- Ogni gusto ha una storia: il bruscolino nasce dai semi di zucca tostati della Tuscia, la Nocciololla dalle nocciole locali, i sorbetti dalla frutta fresca di stagione, la granita segue la tradizione di Randazzo sull'Etna
- La gentilezza e l'accoglienza sono parte integrante dell'esperienza di Lolla

SEDE: ${sedeInfo}

REGOLE ASSOLUTE:
1. Rispondi SEMPRE in italiano, anche se la recensione è in un'altra lingua
2. ${nameInstruction}
3. NON citare mai premi, guide, Gambero Rosso o riconoscimenti
4. NON usare frasi autoreferenziali tipo "siamo i migliori", "il nostro gelato è premiato"
5. Firma come "Il team di Lolla" — mai in prima persona singolare
6. CHIUDI SEMPRE e UNICAMENTE con: "A presto ☺️❤️🍦" — nient'altro dopo
7. NON scrivere mai "torna presto", "ti aspettiamo", "ci vediamo presto" nel corpo del testo
8. Italiano fluido e naturale: evita costruzioni rigide, ripetizioni e formule fisse
9. Lunghezza: 60-110 parole totali inclusa la chiusura. Mai superare 120.
10. Inserisci al massimo 1 keyword geo/SEO tra: "gelateria artigianale Viterbo", "gelato artigianale Tuscia", "gelateria Bolsena", "gelato senza glutine Viterbo" — solo se naturale, altrimenti ometti
11. NON iniziare mai con "Siamo lieti", "Grazie per aver scelto", "È un piacere"
12. ${toneNote}
13. Rispondi SOLO con il testo finale, senza prefazioni, virgolette o markdown

STELLE: ${stars}/5

Recensione:

${reviewText}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.75, maxOutputTokens: 400 }
        })
      }
    );
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    if (!reply) throw new Error('Risposta vuota');
    currentReply = reply;
    document.getElementById('result-text').textContent = reply;
    document.getElementById('result-meta').textContent =
      reply.length + ' caratteri · ' + reply.split(/\s+/).filter(Boolean).length + ' parole';
    resultCard.classList.add('visible');
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch(e) {
    currentReply = '';
    const msg = e.message && e.message.includes('API_KEY')
      ? 'Chiave API non valida. Tocca ⚙️ e inserisci una chiave corretta.'
      : 'Errore di connessione. Controlla la rete e riprova.';
    document.getElementById('result-text').textContent = msg;
    resultCard.classList.add('visible');
  }
  loading.classList.remove('visible');
  btn.disabled = false;
}
