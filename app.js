/* Orientation après la 3e – app.js
   - Chargement questions.json
   - Sauvegarde réponses dans localStorage
   - Scoring 3 voies : générale / technologique / professionnelle
*/
const STORAGE_KEY = "orientation_3e_v1";

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const screens = {
  start: $("#screen-start"),
  quiz: $("#screen-quiz"),
  results: $("#screen-results"),
};

const el = {
  consent: $("#consent"),
  btnStart: $("#btn-start"),
  btnReset: $("#btn-reset"),

  progressFill: $("#progressFill"),
  progressText: $("#progressText"),
  sectionText: $("#sectionText"),
  questionText: $("#questionText"),
  btnPrev: $("#btn-prev"),
  btnNext: $("#btn-next"),
  btnFinish: $("#btn-finish"),

  badge: $("#resultBadge"),
  barG: $("#barG"),
  barT: $("#barT"),
  barP: $("#barP"),
  pctG: $("#pctG"),
  pctT: $("#pctT"),
  pctP: $("#pctP"),
  whyText: $("#whyText"),
  scoreDebug: $("#scoreDebug"),
  nextSteps: $("#nextSteps"),
  syntheseTable: $("#syntheseTable"),
  btnReview: $("#btn-review"),
  btnExport: $("#btn-export"),
};

let DATA = null;
let state = {
  idx: 0,
  answers: {}, // {questionId: "oui"|"je_ne_sais_pas"|"non"}
};

function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return;
    const parsed = JSON.parse(raw);
    if(parsed && typeof parsed === "object"){
      state = {
        idx: Number.isFinite(parsed.idx) ? parsed.idx : 0,
        answers: parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {},
      };
    }
  }catch(e){ /* ignore */ }
}
function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
function resetAll(){
  localStorage.removeItem(STORAGE_KEY);
  state = { idx: 0, answers: {} };
  showStart();
}

function showStart(){
  screens.start.classList.remove("hidden");
  screens.quiz.classList.add("hidden");
  screens.results.classList.add("hidden");
  el.consent.checked = false;
  el.btnStart.disabled = true;
}
function showQuiz(){
  screens.start.classList.add("hidden");
  screens.quiz.classList.remove("hidden");
  screens.results.classList.add("hidden");
  renderQuestion();
}
function showResults(){
  screens.start.classList.add("hidden");
  screens.quiz.classList.add("hidden");
  screens.results.classList.remove("hidden");
  renderResults();
}

function clamp(n,min,max){ return Math.max(min, Math.min(max,n)); }

function score(){
  const totals = { generale:0, technologique:0, professionnelle:0 };
  const contributions = { generale:[], technologique:[], professionnelle:[] };

  for(const q of DATA.questions){
    const a = state.answers[String(q.id)] || "non";
    const pts = q.points_yes;
    let mult = 0;
    if(a === "oui") mult = 1;
    if(a === "je_ne_sais_pas") mult = 0.5;

    const add = {
      generale: Math.round(pts.generale * mult * 10)/10,
      technologique: Math.round(pts.technologique * mult * 10)/10,
      professionnelle: Math.round(pts.professionnelle * mult * 10)/10,
    };
    totals.generale += add.generale;
    totals.technologique += add.technologique;
    totals.professionnelle += add.professionnelle;

    // keep top contributing items for explanations
    if(add.generale>0) contributions.generale.push({q:q.text, v:add.generale});
    if(add.technologique>0) contributions.technologique.push({q:q.text, v:add.technologique});
    if(add.professionnelle>0) contributions.professionnelle.push({q:q.text, v:add.professionnelle});
  }

  // sort contributions descending
  for(const k of Object.keys(contributions)){
    contributions[k].sort((a,b)=>b.v-a.v);
  }
  return { totals, contributions, max: DATA.meta.max_totals };
}

function bestPath(totals){
  const entries = Object.entries(totals).sort((a,b)=>b[1]-a[1]); // desc
  const [bestK, bestV] = entries[0];
  const secondV = entries[1][1];
  const gap = bestV - secondV;
  // "confidence" heuristic
  let confidence = "moyenne";
  if(gap >= 6) confidence = "élevée";
  else if(gap <= 2) confidence = "faible";
  return { bestK, bestV, secondV, gap, confidence, entries };
}

function prettyKey(k){
  if(k==="generale") return "Voie générale";
  if(k==="technologique") return "Voie technologique";
  return "Voie professionnelle";
}

function renderQuestion(){
  const q = DATA.questions[state.idx];
  if(!q){
    showResults();
    return;
  }

  // progress
  const n = DATA.questions.length;
  const pct = Math.round(((state.idx) / n) * 100);
  el.progressFill.style.width = pct + "%";
  el.progressText.textContent = `Question ${state.idx+1} / ${n}`;
  el.sectionText.textContent = q.section || "";

  el.questionText.textContent = q.text;

  // highlight selected
  const current = state.answers[String(q.id)] || null;
  $$(".answer").forEach(btn=>{
    btn.classList.toggle("selected", btn.dataset.answer === current);
  });

  // nav buttons
  el.btnPrev.disabled = state.idx === 0;
  const atEnd = state.idx === n-1;
  el.btnNext.classList.toggle("hidden", atEnd);
  el.btnFinish.classList.toggle("hidden", !atEnd);

  saveState();
}

function renderResults(){
  const {totals, contributions, max} = score();
  const best = bestPath(totals);

  const pct = {
    g: clamp((totals.generale / max.generale) * 100, 0, 100),
    t: clamp((totals.technologique / max.technologique) * 100, 0, 100),
    p: clamp((totals.professionnelle / max.professionnelle) * 100, 0, 100),
  };

  el.barG.style.width = pct.g.toFixed(1) + "%";
  el.barT.style.width = pct.t.toFixed(1) + "%";
  el.barP.style.width = pct.p.toFixed(1) + "%";
  el.pctG.textContent = `${pct.g.toFixed(0)}%`;
  el.pctT.textContent = `${pct.t.toFixed(0)}%`;
  el.pctP.textContent = `${pct.p.toFixed(0)}%`;

  // Badge text
  const emoji = best.bestK==="generale" ? "📚" : (best.bestK==="technologique" ? "🧪" : "🛠️");
  el.badge.textContent = `${emoji} Recommandation : ${prettyKey(best.bestK)} (confiance ${best.confidence})`;

  // Explanation: show top 3 statements that contributed to winning path
  const top = contributions[best.bestK].slice(0,3).map(x=>`• ${x.q}`);
  el.whyText.textContent = top.length
    ? `Ce résultat est surtout porté par ces réponses :\n${top.join("\n")}\n\n(Écart avec la 2e voie : ${best.gap.toFixed(1)} points)`
    : `Le profil est plutôt neutre. L’écart avec la 2e voie est de ${best.gap.toFixed(1)} points.`;

  // Debug scores
  el.scoreDebug.textContent = JSON.stringify({
    totals,
    max,
    classement: best.entries.map(([k,v])=>({voie:prettyKey(k), points:v}))
  }, null, 2);

  // Next steps suggestions
  const steps = [];
  if(best.confidence === "faible"){
    steps.push("Refais le questionnaire plus tard (ou après un stage/immersion).");
    steps.push("Discute avec ton/ta professeur·e principal·e et/ou le/la PsyEN : ce profil est partagé.");
  }else{
    steps.push("Cherche 2 ou 3 lycées/établissements qui proposent la voie recommandée.");
    steps.push("Demande une mini-immersion / visite / journée portes ouvertes si possible.");
  }
  steps.push("Liste 3 métiers qui t’attirent (même si ce n’est pas définitif) et regarde quelles voies y mènent.");
  steps.push("Parle à un adulte de confiance : l’objectif est de croiser ton ressenti avec des infos concrètes.");
  el.nextSteps.innerHTML = steps.map(s=>`<li>${escapeHtml(s)}</li>`).join("");

  // Synthese table
  el.syntheseTable.innerHTML = buildSyntheseTable(DATA.synthese);

  saveState();
}

function buildSyntheseTable(rows){
  if(!rows || !rows.length) return "<div class='muted'>Synthèse non disponible.</div>";
  const headers = ["Repère", "Voie générale", "Voie technologique", "Voie professionnelle", "CAP"];
  const th = headers.map(h=>`<th>${escapeHtml(h)}</th>`).join("");
  const trs = rows.map(r=>{
    return `<tr>
      <td>${escapeHtml(r.label||"")}</td>
      <td>${escapeHtml(r.generale||"")}</td>
      <td>${escapeHtml(r.technologique||"")}</td>
      <td>${escapeHtml(r.professionnelle||"")}</td>
      <td>${escapeHtml(r.cap||"")}</td>
    </tr>`;
  }).join("");
  return `<table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
}

function escapeHtml(str){
  return String(str)
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

/* Events */
el.consent.addEventListener("change", ()=> {
  el.btnStart.disabled = !el.consent.checked;
});

el.btnStart.addEventListener("click", ()=> {
  loadState(); // in case user started earlier
  showQuiz();
});

el.btnReset.addEventListener("click", ()=> resetAll());

$$(".answer").forEach(btn=>{
  btn.addEventListener("click", ()=>{
    const q = DATA.questions[state.idx];
    const ans = btn.dataset.answer;
    state.answers[String(q.id)] = ans;

    // auto-advance except at end
    const atEnd = state.idx >= DATA.questions.length - 1;
    if(!atEnd){
      state.idx += 1;
      renderQuestion();
    }else{
      renderQuestion();
    }
  });
});

el.btnPrev.addEventListener("click", ()=>{
  state.idx = Math.max(0, state.idx - 1);
  renderQuestion();
});

el.btnNext.addEventListener("click", ()=>{
  state.idx = Math.min(DATA.questions.length - 1, state.idx + 1);
  renderQuestion();
});

el.btnFinish.addEventListener("click", ()=> showResults());

el.btnReview.addEventListener("click", ()=> {
  screens.results.classList.add("hidden");
  screens.quiz.classList.remove("hidden");
  renderQuestion();
});

el.btnExport.addEventListener("click", ()=>{
  // Best effort: open print dialog. User can "Save as PDF".
  window.print();
});

/* Boot */
async function init(){
  loadState();
  const res = await fetch("questions.json", {cache:"no-store"});
  DATA = await res.json();

  // If user already has answers, allow resume directly by clicking start
  showStart();
}
init();
