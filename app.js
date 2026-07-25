(function () {
  "use strict";

  const SECTIONS = [
    { key: "Dispatch", title: "Dispatch & Responding Units" },
    { key: "Arrival", title: "Arrival & Presentation" },
    { key: "History", title: "History of Event" },
    { key: "Complaint", title: "Complaint & Medical History" },
    { key: "Assessment", title: "Initial Assessment" },
    { key: "Vitals", title: "Vitals & Monitoring" },
    { key: "Treatment", title: "Treatments" },
    { key: "Extrication", title: "Extrication & Movement" },
    { key: "Reassessment", title: "Reassessment & Transport" },
    { key: "Notification", title: "Hospital Notification" },
    { key: "Disposition", title: "Arrival & Transfer of Care" }
  ];

  const DEFAULT_TEACH_ME = [
    "Convert rough notes, abbreviations, fragments, and voice-dictation errors into a polished PCR narrative.",
    "Write in chronological order as one continuous narrative without headings or bullet points.",
    "Correct spelling, grammar, punctuation, and medical terminology.",
    "Preserve all clinically relevant information provided.",
    "Keep language objective, professional, and nonjudgmental.",
    "Clearly identify whether information came from the patient, family, bystanders, or other responders.",
    "Do not add or assume findings, treatments, diagnoses, times, medication responses, or circumstances that were not provided.",
    "Do not remove unusual or conflicting information.",
    "Avoid diagnosing the cause of symptoms unless already established.",
    "Include pertinent negatives when supplied.",
    "Refer to the patient as Pt after the initial age/sex identification.",
    "Use standard EMS abbreviations and terminology.",
    "When appropriate, use \"became emotionally distressed\" instead of \"became agitated.\""
  ];

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // A "quick phrase" is a template with zero fields — clicking it inserts `template` verbatim.
  // A "single-button" template (one field, type buttons) auto-inserts once a choice is made.
  // Everything else needs an explicit Insert click.
  const DEFAULT_TEMPLATES = {
    Dispatch: [
      {
        id: uid(), title: "Dispatch / opening line",
        template: "{unit} disp with {mutualUnit} and {mutualCompany} for report of {reason}.",
        fields: [
          { key: "unit", label: "Your unit", type: "buttons", options: ["Medic 1", "Medic 2", "Medic 3"] },
          { key: "mutualUnit", label: "Assisting engine / unit #", type: "text", placeholder: "E9" },
          { key: "mutualCompany", label: "Mutual aid company", type: "buttons", options: ["Atlantic BLS"] },
          { key: "reason", label: "Dispatch reason", type: "dropdown", allowCustom: true, options: [
            "difficulty breathing", "chest pain", "a seizure", "altered mental status", "a tachycardic patient",
            "a motor vehicle collision", "a fall", "an unconscious/syncopal episode", "abdominal pain",
            "an allergic reaction", "a possible overdose", "a psychiatric emergency", "a traumatic injury", "a sick person"
          ] }
        ]
      }
    ],
    Arrival: [
      {
        id: uid(), title: "Scene safety",
        template: "Scene was {sceneSafety}.",
        fields: [{ key: "sceneSafety", label: "Scene safety", type: "buttons", options: [
          "safe on arrival", "made safe by law enforcement prior to arrival", "staged until scene was secured"
        ] }]
      },
      {
        id: uid(), title: "Position / presentation found",
        template: "On arrival, pt was found {position}.",
        fields: [{ key: "position", label: "Position found", type: "buttons", options: [
          "sitting in a chair", "supine on the floor", "supine in bed", "in a position of comfort", "standing", "ambulatory on scene"
        ] }]
      }
    ],
    History: [
      {
        id: uid(), title: "Reported history / circumstances",
        template: "{historian} reports {history}.",
        fields: [
          { key: "historian", label: "Source", type: "buttons", options: ["Pt", "Family", "Bystanders", "Other responders on scene"] },
          { key: "history", label: "What was reported", type: "text", placeholder: "e.g. no recent illness or injury, normal day prior to onset" }
        ]
      }
    ],
    Complaint: [
      {
        id: uid(), title: "Chief complaint & history",
        template: "Pt's chief complaint is {complaint}. Pertinent medical history includes {pmh}.",
        fields: [
          { key: "complaint", label: "Chief complaint", type: "text", placeholder: "e.g. substernal chest pain" },
          { key: "pmh", label: "Pertinent history (meds, allergies, PMH)", type: "text", placeholder: "e.g. HTN, previous MI, no known allergies" }
        ]
      }
    ],
    Assessment: [
      { id: uid(), title: "Extremities normal", template: "Pt demonstrates spontaneous movement of all extremities with no motor or sensory deficits noted.", fields: [] },
      { id: uid(), title: "Denies CP/SOB/ABD pain, lungs clear", template: "Pt denies chest pain, shortness of breath, or abdominal pain. Lung sounds are clear bilaterally with equal rise and fall of the chest noted.", fields: [] },
      { id: uid(), title: "Head/neck normal", template: "PERRLA; HEENT exam negative; neck supple; no JVD; trachea midline.", fields: [] },
      { id: uid(), title: "Abdomen normal", template: "Abdomen is soft, nontender, and non-distended with no reported pain or discomfort.", fields: [] },
      { id: uid(), title: "Perfusion normal", template: "CSM intact x4 with capillary refill less than 3 seconds.", fields: [] },
      { id: uid(), title: "No trauma noted", template: "No recent trauma was reported by pt, and no obvious signs of trauma were noted during assessment.", fields: [] }
    ],
    Vitals: [
      {
        id: uid(), title: "Initial vital signs",
        template: "Initial vital signs were blood pressure {bp}, heart rate {hr}, respiratory rate {rr}, SpO2 {spo2}%, blood glucose {bgl}.",
        fields: [
          { key: "bp", label: "BP", type: "text", placeholder: "120/80" },
          { key: "hr", label: "HR", type: "text", placeholder: "88" },
          { key: "rr", label: "RR", type: "text", placeholder: "16" },
          { key: "spo2", label: "SpO2", type: "text", placeholder: "98" },
          { key: "bgl", label: "BGL", type: "text", placeholder: "N/A" }
        ]
      },
      {
        id: uid(), title: "IV established",
        template: "A {gauge} ga IV was established in the {site}.",
        fields: [
          { key: "gauge", label: "Gauge", type: "buttons", options: ["14", "16", "18", "20", "22", "24"] },
          { key: "site", label: "Site", type: "dropdown", allowCustom: true, options: ["L AC", "R AC", "L hand", "R hand", "L FA", "R FA", "EJ", "IO"] }
        ]
      },
      { id: uid(), title: "No IV — poor access", template: "IV access was not attempted due to poor vascular access and pt's stable condition.", fields: [] },
      {
        id: uid(), title: "4-lead ECG",
        template: "4-lead ECG shows {rhythm} @ {rate} BPM with no ectopy.",
        fields: [
          { key: "rhythm", label: "Rhythm", type: "dropdown", allowCustom: true, options: ["sinus rhythm", "sinus tachycardia", "sinus bradycardia", "atrial fibrillation", "atrial flutter", "supraventricular tachycardia"] },
          { key: "rate", label: "Rate", type: "text", placeholder: "90" }
        ]
      },
      {
        id: uid(), title: "12-lead ECG",
        template: "12-lead ECG shows {rhythm} @ {rate} BPM with no ectopy or acute ST elevation.",
        fields: [
          { key: "rhythm", label: "Rhythm", type: "dropdown", allowCustom: true, options: ["sinus rhythm", "sinus tachycardia", "sinus bradycardia", "atrial fibrillation", "atrial flutter", "supraventricular tachycardia"] },
          { key: "rate", label: "Rate", type: "text", placeholder: "78" }
        ]
      },
      {
        id: uid(), title: "12-lead STEMI finding",
        template: "12-lead ECG demonstrates ST-segment elevation in leads {leads}, consistent with a {location} STEMI.",
        fields: [
          { key: "leads", label: "Leads", type: "text", placeholder: "II, III, aVF" },
          { key: "location", label: "Location", type: "dropdown", allowCustom: true, options: ["anterior", "inferior", "lateral", "septal", "extensive anterior"] }
        ]
      },
      {
        id: uid(), title: "O2 applied",
        template: "O2 was administered via {device} @ {rate} LPM.",
        fields: [
          { key: "device", label: "Device", type: "buttons", options: ["n/c", "NRB", "BVM", "blow-by"] },
          { key: "rate", label: "Flow rate", type: "text", placeholder: "5" }
        ]
      }
    ],
    Treatment: [
      { id: uid(), title: "Duoneb — improved", template: "Duoneb was administered with improvement in oxygen saturation and decreased work of breathing.", fields: [] },
      {
        id: uid(), title: "Medication given",
        template: "{treatment} was administered, {result}.",
        fields: [
          { key: "treatment", label: "Treatment", type: "buttons", options: [
            "Aspirin 324mg PO", "Nitroglycerin SL", "Albuterol via nebulizer", "Zofran IV/IM", "Narcan IN/IM", "Fentanyl IV", "Epinephrine IM"
          ] },
          { key: "result", label: "Result", type: "buttons", options: ["without complication", "with improvement noted", "with no change noted"] }
        ]
      }
    ],
    Extrication: [
      { id: uid(), title: "Stair chair", template: "Pt was extricated via stair chair to the stretcher, secured with all straps, and loaded into the ambulance.", fields: [] }
    ],
    Reassessment: [
      { id: uid(), title: "Transport — unchanged", template: "Pt was monitored throughout transport with no significant change in condition noted.", fields: [] },
      { id: uid(), title: "Transport — improved", template: "Pt was monitored throughout transport with continued improvement in overall condition.", fields: [] },
      { id: uid(), title: "Complaint-free during transport", template: "Pt remained complaint-free and rested comfortably during transport.", fields: [] },
      {
        id: uid(), title: "Transport condition",
        template: "Pt transported {priority} to {facility}, {securement}.",
        fields: [
          { key: "priority", label: "Priority", type: "buttons", options: ["priority 1, emergent", "priority 2, non-emergent"] },
          { key: "facility", label: "Destination", type: "text", placeholder: "Salem ER" },
          { key: "securement", label: "Securement", type: "buttons", options: [
            "secured to the stretcher via shoulder and waist straps", "seated upright and secured with the shoulder harness"
          ] }
        ]
      },
      {
        id: uid(), title: "Repeat vitals",
        template: "Repeat vital signs were blood pressure {bp}, heart rate {hr}, respiratory rate {rr}, SpO2 {spo2}%.",
        fields: [
          { key: "bp", label: "BP", type: "text", placeholder: "118/76" },
          { key: "hr", label: "HR", type: "text", placeholder: "82" },
          { key: "rr", label: "RR", type: "text", placeholder: "16" },
          { key: "spo2", label: "SpO2", type: "text", placeholder: "99" }
        ]
      }
    ],
    Notification: [
      {
        id: uid(), title: "Hospital notified",
        template: "{facility} was notified via cell phone on a recorded line.",
        fields: [{ key: "facility", label: "Facility", type: "text", placeholder: "Salem ER" }]
      },
      {
        id: uid(), title: "Activation notified",
        template: "{facility} was notified of a {activation} activation via cell phone on a recorded line.",
        fields: [
          { key: "facility", label: "Facility", type: "text", placeholder: "Salem ER" },
          { key: "activation", label: "Activation type", type: "dropdown", allowCustom: true, options: ["STEMI", "stroke", "trauma", "sepsis"] }
        ]
      }
    ],
    Disposition: [
      { id: uid(), title: "Transported without incident", template: "Pt was transported to the receiving facility without incident.", fields: [] },
      { id: uid(), title: "Stand-pivot to hospital bed", template: "Pt transferred from the stretcher to the hospital bed via stand and pivot without difficulty.", fields: [] },
      {
        id: uid(), title: "Care transferred",
        template: "Care and report were transferred to {receiver} at {facility}.",
        fields: [
          { key: "receiver", label: "Received by", type: "buttons", options: ["the receiving RN", "the receiving RN and MD", "triage staff", "the charge nurse"] },
          { key: "facility", label: "Facility", type: "text", placeholder: "Salem ER" }
        ]
      }
    ]
  };

  let templates = {};
  let teachMeRules = [];
  let styleExamples = [];
  let archive = [];
  let activeSection = SECTIONS[0].key;
  let fieldState = {};

  const $ = (id) => document.getElementById(id);
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function optLabel(o) { return typeof o === "string" ? o : o.label; }
  function optValue(o) { return typeof o === "string" ? o : o.value; }

  // ---------- persistence ----------
  function load() {
    try { templates = JSON.parse(localStorage.getItem("ems-templates")) || null; } catch (e) { templates = null; }
    if (!templates) { templates = JSON.parse(JSON.stringify(DEFAULT_TEMPLATES)); saveTemplates(); }

    try { teachMeRules = JSON.parse(localStorage.getItem("ems-teach-me")) || null; } catch (e) { teachMeRules = null; }
    if (!teachMeRules) { teachMeRules = DEFAULT_TEACH_ME.slice(); saveTeachMe(); }

    try { styleExamples = JSON.parse(localStorage.getItem("ems-style-examples")) || []; } catch (e) { styleExamples = []; }
    try { archive = JSON.parse(localStorage.getItem("ems-archive")) || []; } catch (e) { archive = []; }

    $("notesBox").value = localStorage.getItem("ems-current-notes") || "";
    $("draftBox").value = localStorage.getItem("ems-current-draft") || "";
  }
  function saveTemplates() { localStorage.setItem("ems-templates", JSON.stringify(templates)); }
  function saveTeachMe() { localStorage.setItem("ems-teach-me", JSON.stringify(teachMeRules)); }
  function saveExamples() { localStorage.setItem("ems-style-examples", JSON.stringify(styleExamples)); }
  function saveArchive() { localStorage.setItem("ems-archive", JSON.stringify(archive)); }
  function persistDraftState() {
    localStorage.setItem("ems-current-notes", $("notesBox").value);
    localStorage.setItem("ems-current-draft", $("draftBox").value);
  }

  // ---------- section tabs ----------
  function renderSectionTabs() {
    const bar = $("sectionTabs");
    bar.innerHTML = "";
    SECTIONS.forEach((sec, idx) => {
      const t = document.createElement("button");
      t.className = "section-tab" + (sec.key === activeSection ? " active" : "");
      t.innerHTML = `<span class="num">${idx + 1}</span>${escapeHtml(sec.title)}`;
      t.onclick = () => { activeSection = sec.key; renderSectionTabs(); renderBuilder(); };
      bar.appendChild(t);
    });
  }

  // ---------- template engine ----------
  function assemble(tpl, values) {
    return tpl.template.replace(/\{(\w+)\}/g, (m, key) => {
      const v = values[key];
      return (v !== undefined && v !== null && v !== "") ? v : `[${labelFor(tpl, key)}]`;
    });
  }
  function labelFor(tpl, key) {
    const f = tpl.fields.find(f => f.key === key);
    return f ? f.label : key;
  }
  function isComplete(tpl, values) {
    return tpl.fields.every(f => values[f.key] !== undefined && values[f.key] !== null && values[f.key] !== "");
  }

  function renderBuilder() {
    const wrap = $("builderWrap");
    wrap.innerHTML = "";
    const list = templates[activeSection] || [];
    if (!list.length) {
      wrap.innerHTML = '<div class="empty-hint">No templates in this section yet. Add one in settings.</div>';
    } else {
      list.forEach(tpl => renderTemplate(tpl, wrap));
    }

    // manual "type your own" box for this section
    const manual = document.createElement("div");
    manual.className = "manual-entry";
    manual.innerHTML = `
      <span class="field-label">Or type your own sentence for this section</span>
      <textarea id="manualBox" style="min-height:60px;" placeholder="Type a custom sentence and insert it directly..."></textarea>
      <div class="template-actions">
        <button class="btn btn-primary btn-sm" id="manualInsertBtn">Insert</button>
      </div>
    `;
    wrap.appendChild(manual);
    $("manualInsertBtn").onclick = () => {
      const val = $("manualBox").value.trim();
      if (!val) return;
      insertSentence(val);
      $("manualBox").value = "";
    };
  }

  function renderTemplate(tpl, wrap) {
    if (!fieldState[tpl.id]) fieldState[tpl.id] = {};
    const values = fieldState[tpl.id];

    // zero-field quick phrase
    if (!tpl.fields.length) {
      const b = document.createElement("button");
      b.className = "quick-phrase-btn";
      b.textContent = tpl.title;
      b.title = tpl.template;
      b.onclick = () => insertSentence(tpl.template);
      wrap.appendChild(b);
      return;
    }

    const block = document.createElement("div");
    block.className = "template-block";
    const title = document.createElement("div");
    title.className = "template-title";
    title.textContent = tpl.title;
    block.appendChild(title);

    tpl.fields.forEach(field => {
      const row = document.createElement("div");
      row.className = "field-row";
      const lbl = document.createElement("span");
      lbl.className = "field-label";
      lbl.textContent = field.label;
      row.appendChild(lbl);

      if (field.type === "buttons") {
        const group = document.createElement("div");
        group.className = "choice-group";
        field.options.forEach(opt => {
          const label = optLabel(opt), val = optValue(opt);
          const b = document.createElement("button");
          b.className = "choice-btn" + (values[field.key] === val ? " selected" : "");
          b.textContent = label;
          b.onclick = () => {
            values[field.key] = (values[field.key] === val) ? undefined : val;
            renderBuilder();
            maybeAutoInsert(tpl, values);
          };
          group.appendChild(b);
        });
        row.appendChild(group);
      } else if (field.type === "dropdown") {
        const sel = document.createElement("select");
        const blank = document.createElement("option");
        blank.value = ""; blank.textContent = "— select —";
        sel.appendChild(blank);
        field.options.forEach(opt => {
          const label = optLabel(opt), val = optValue(opt);
          const o = document.createElement("option");
          o.value = val; o.textContent = label;
          if (values[field.key] === val) o.selected = true;
          sel.appendChild(o);
        });
        if (field.allowCustom) {
          const custom = document.createElement("option");
          custom.value = "__custom__"; custom.textContent = "Custom…";
          sel.appendChild(custom);
        }
        const customBox = document.createElement("input");
        customBox.type = "text";
        customBox.className = "custom-input";
        customBox.placeholder = "Type custom text";
        const usingCustom = values[field.key + "__isCustom"];
        customBox.style.display = usingCustom ? "block" : "none";
        if (usingCustom) { customBox.value = values[field.key] || ""; sel.value = "__custom__"; }

        sel.onchange = () => {
          if (sel.value === "__custom__") {
            values[field.key + "__isCustom"] = true;
            values[field.key] = "";
            renderBuilder();
          } else {
            values[field.key + "__isCustom"] = false;
            values[field.key] = sel.value;
            renderBuilder();
            maybeAutoInsert(tpl, values);
          }
        };
        customBox.oninput = () => {
          values[field.key] = customBox.value;
          updatePreview(tpl, values, block);
        };
        row.appendChild(sel);
        row.appendChild(customBox);
      } else {
        const inp = document.createElement("input");
        inp.type = field.type === "number" ? "number" : "text";
        inp.placeholder = field.placeholder || "";
        inp.value = values[field.key] || "";
        inp.oninput = () => {
          values[field.key] = inp.value;
          updatePreview(tpl, values, block);
        };
        row.appendChild(inp);
      }
      block.appendChild(row);
    });

    const preview = document.createElement("div");
    preview.className = "preview-box";
    block.appendChild(preview);

    const actions = document.createElement("div");
    actions.className = "template-actions";
    const insertBtn = document.createElement("button");
    insertBtn.className = "btn btn-primary btn-sm";
    insertBtn.textContent = "Insert into narrative";
    insertBtn.onclick = () => insertSentence(assemble(tpl, values));
    const resetBtn = document.createElement("button");
    resetBtn.className = "btn btn-ghost btn-sm";
    resetBtn.textContent = "Reset";
    resetBtn.onclick = () => { fieldState[tpl.id] = {}; renderBuilder(); };
    actions.appendChild(insertBtn);
    actions.appendChild(resetBtn);
    block.appendChild(actions);

    wrap.appendChild(block);
    updatePreview(tpl, values, block);
  }

  function updatePreview(tpl, values, block) {
    const preview = block.querySelector(".preview-box");
    const text = assemble(tpl, values);
    preview.textContent = text;
    preview.classList.toggle("filled", isComplete(tpl, values));
  }

  // single-field, button-only templates auto-insert on click for speed
  function maybeAutoInsert(tpl, values) {
    if (tpl.fields.length === 1 && tpl.fields[0].type === "buttons" && isComplete(tpl, values)) {
      insertSentence(assemble(tpl, values));
      fieldState[tpl.id] = {};
      renderBuilder();
    }
  }

  function insertSentence(text) {
    const box = $("draftBox");
    const start = box.selectionStart ?? box.value.length;
    const end = box.selectionEnd ?? box.value.length;
    const before = box.value.slice(0, start);
    const after = box.value.slice(end);
    const needsSpace = before.length && !before.endsWith(" ") && !before.endsWith("\n");
    const insert = (needsSpace ? " " : "") + text + " ";
    box.value = before + insert + after;
    const pos = (before + insert).length;
    box.focus();
    box.setSelectionRange(pos, pos);
    persistDraftState();
  }

  // ---------- AI drafting ----------
  async function draftNarrative() {
    const notes = $("notesBox").value.trim();
    const statusEl = $("draftStatus");
    if (!notes) {
      statusEl.textContent = "Add shorthand notes first.";
      statusEl.className = "status-line err";
      return;
    }
    const btn = $("draftBtn");
    btn.disabled = true;
    statusEl.textContent = "Drafting…";
    statusEl.className = "status-line";
    try {
      const resp = await fetch("/.netlify/functions/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes, styleExamples, teachMeRules })
      });
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody.error || `Request failed (${resp.status})`);
      }
      const data = await resp.json();
      $("draftBox").value = (data.narrative || "").trim();
      persistDraftState();
      statusEl.textContent = "Draft ready — review before charting.";
      statusEl.className = "status-line ok";
    } catch (err) {
      console.error(err);
      statusEl.textContent = "Draft failed: " + err.message;
      statusEl.className = "status-line err";
    } finally {
      btn.disabled = false;
    }
  }

  // ---------- AI review ----------
  async function reviewNarrative() {
    const narrative = $("draftBox").value.trim();
    const statusEl = $("reviewStatus");
    const resultsEl = $("reviewResults");
    if (!narrative) {
      statusEl.textContent = "Nothing to review yet.";
      statusEl.className = "status-line err";
      return;
    }
    const btn = $("reviewBtn");
    btn.disabled = true;
    statusEl.textContent = "Reviewing…";
    statusEl.className = "status-line";
    resultsEl.innerHTML = "";
    try {
      const resp = await fetch("/.netlify/functions/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ narrative, styleExamples, teachMeRules })
      });
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody.error || `Request failed (${resp.status})`);
      }
      const data = await resp.json();
      renderReview(data);
      statusEl.textContent = "Review complete.";
      statusEl.className = "status-line ok";
    } catch (err) {
      console.error(err);
      statusEl.textContent = "Review failed: " + err.message;
      statusEl.className = "status-line err";
    } finally {
      btn.disabled = false;
    }
  }

  function renderReview(data) {
    const resultsEl = $("reviewResults");
    resultsEl.innerHTML = "";
    const gaps = Array.isArray(data.gaps) ? data.gaps : [];
    if (!gaps.length) {
      resultsEl.innerHTML = '<div class="review-complete">Review before submitting: Narrative appears complete based on the information provided.</div>';
      return;
    }
    gaps.forEach((gap, idx) => {
      const card = document.createElement("div");
      card.className = "review-card";
      const tpl = gap.template && gap.template.includes("{answer}") ? gap.template : "{answer}";
      card.innerHTML = `
        <span class="cat">${escapeHtml(gap.category || "Note")}</span>
        <div class="q">${escapeHtml(gap.question || "")}</div>
        <div class="card-row">
          <input type="text" id="gapAnswer-${idx}" placeholder="Your answer (or 'not obtained' / 'deferred')">
          <button class="btn btn-primary btn-sm" id="gapAdd-${idx}">Add</button>
          <button class="btn btn-ghost btn-sm" id="gapDismiss-${idx}">Dismiss</button>
        </div>
      `;
      resultsEl.appendChild(card);
      $(`gapAdd-${idx}`).onclick = () => {
        const ans = $(`gapAnswer-${idx}`).value.trim();
        if (!ans) return;
        const sentence = tpl.replace("{answer}", ans);
        insertSentence(sentence);
        card.remove();
      };
      $(`gapDismiss-${idx}`).onclick = () => card.remove();
    });
  }

  // ---------- archive ----------
  function renderArchiveList() {
    const list = $("archiveList");
    list.innerHTML = "";
    if (!archive.length) { list.innerHTML = '<div class="empty-hint">No saved reports yet.</div>'; return; }
    archive.slice().reverse().forEach(entry => {
      const item = document.createElement("div");
      item.className = "list-item";
      const preview = entry.narrative.length > 100 ? entry.narrative.slice(0, 100) + "…" : entry.narrative;
      item.innerHTML = `<div class="txt"><b>${escapeHtml(entry.label)}</b> <span style="opacity:.6">${escapeHtml(entry.date)}</span><br>${escapeHtml(preview)}</div>`;
      const actions = document.createElement("div");
      actions.className = "actions";
      const loadBtn = document.createElement("button");
      loadBtn.className = "load-btn"; loadBtn.textContent = "Load";
      loadBtn.onclick = () => {
        if ($("draftBox").value.trim() && !confirm("Replace the current draft with this saved report?")) return;
        $("draftBox").value = entry.narrative;
        persistDraftState();
        closeArchive();
      };
      const del = document.createElement("button");
      del.className = "del-btn"; del.textContent = "✕";
      del.onclick = () => {
        archive = archive.filter(e => e.id !== entry.id);
        saveArchive(); renderArchiveList();
      };
      actions.appendChild(loadBtn); actions.appendChild(del);
      item.appendChild(actions);
      list.appendChild(item);
    });
  }

  function saveCurrentToArchive(clearAfter) {
    const narrative = $("draftBox").value.trim();
    if (!narrative) { alert("Nothing to save yet."); return; }
    const label = prompt("Label for this report (e.g. \"Seizure – 2M\"):", "");
    if (label === null) return;
    archive.push({
      id: uid(),
      label: label.trim() || "Untitled report",
      date: new Date().toLocaleDateString(),
      narrative
    });
    saveArchive();
    renderArchiveList();
    if (clearAfter) {
      $("draftBox").value = "";
      $("notesBox").value = "";
      persistDraftState();
    }
  }

  function openArchive() { renderArchiveList(); $("archiveOverlay").style.display = "flex"; }
  function closeArchive() { $("archiveOverlay").style.display = "none"; }

  // ---------- settings: style examples ----------
  function renderExampleList() {
    const list = $("exampleList");
    list.innerHTML = "";
    if (!styleExamples.length) { list.innerHTML = '<div class="empty-hint">No examples saved yet.</div>'; return; }
    styleExamples.forEach((ex, idx) => {
      const item = document.createElement("div");
      item.className = "list-item";
      const preview = ex.length > 140 ? ex.slice(0, 140) + "…" : ex;
      item.innerHTML = `<div class="txt"><b>Example ${idx + 1}</b><br>${escapeHtml(preview)}</div>`;
      const del = document.createElement("button");
      del.className = "del-btn"; del.textContent = "✕";
      del.onclick = () => { styleExamples.splice(idx, 1); saveExamples(); renderExampleList(); };
      item.appendChild(del);
      list.appendChild(item);
    });
  }

  // ---------- settings: teach me ----------
  function renderTeachMeList() {
    const list = $("teachMeList");
    list.innerHTML = "";
    if (!teachMeRules.length) { list.innerHTML = '<div class="empty-hint">No rules saved yet.</div>'; return; }
    teachMeRules.forEach((rule, idx) => {
      const item = document.createElement("div");
      item.className = "list-item";
      item.innerHTML = `<div class="txt">${escapeHtml(rule)}</div>`;
      const del = document.createElement("button");
      del.className = "del-btn"; del.textContent = "✕";
      del.onclick = () => { teachMeRules.splice(idx, 1); saveTeachMe(); renderTeachMeList(); };
      item.appendChild(del);
      list.appendChild(item);
    });
  }

  // ---------- settings: templates ----------
  let draftFieldBuilder = [];

  function renderTemplateSectionSelect() {
    const sel = $("tplSectionSelect");
    sel.innerHTML = "";
    SECTIONS.forEach(sec => {
      const o = document.createElement("option");
      o.value = sec.key; o.textContent = sec.title;
      sel.appendChild(o);
    });
    sel.value = activeSection;
  }

  function renderTemplateList() {
    const list = $("templateList");
    list.innerHTML = "";
    const sec = $("tplSectionSelect").value;
    const items = templates[sec] || [];
    if (!items.length) { list.innerHTML = '<div class="empty-hint">No templates in this section.</div>'; return; }
    items.forEach(tpl => {
      const item = document.createElement("div");
      item.className = "list-item";
      const fieldSummary = tpl.fields.length ? tpl.fields.map(f => `${f.key} (${f.type})`).join(", ") : "none — quick phrase";
      item.innerHTML = `<div class="txt"><b>${escapeHtml(tpl.title)}</b><br>${escapeHtml(tpl.template)}<br><span style="opacity:.7">fields: ${escapeHtml(fieldSummary)}</span></div>`;
      const del = document.createElement("button");
      del.className = "del-btn"; del.textContent = "✕";
      del.onclick = () => {
        templates[sec] = templates[sec].filter(t => t.id !== tpl.id);
        saveTemplates(); renderTemplateList(); renderBuilder();
      };
      item.appendChild(del);
      list.appendChild(item);
    });
  }

  function renderFieldBuilderList() {
    const holder = $("fieldBuilderList");
    holder.innerHTML = "";
    if (!draftFieldBuilder.length) { holder.innerHTML = '<div class="empty-hint">No fields added yet.</div>'; return; }
    draftFieldBuilder.forEach((f, idx) => {
      const item = document.createElement("div");
      item.className = "list-item";
      item.innerHTML = `<div class="txt"><b>{${escapeHtml(f.key)}}</b> — ${escapeHtml(f.label)} <span class="tag">${escapeHtml(f.type)}</span><br>${f.options ? escapeHtml(f.options.join(", ")) : ""}</div>`;
      const del = document.createElement("button");
      del.className = "del-btn"; del.textContent = "✕";
      del.onclick = () => { draftFieldBuilder.splice(idx, 1); renderFieldBuilderList(); };
      item.appendChild(del);
      holder.appendChild(item);
    });
  }

  function wireTemplateBuilderForm() {
    $("fieldTypeSelect").onchange = () => {
      const t = $("fieldTypeSelect").value;
      $("fieldOptionsRow").style.display = (t === "buttons" || t === "dropdown") ? "block" : "none";
      $("fieldCustomRow").style.display = (t === "dropdown") ? "block" : "none";
      $("fieldPlaceholderRow").style.display = (t === "text" || t === "number") ? "block" : "none";
    };

    $("addFieldBtn").onclick = () => {
      const key = $("fieldKey").value.trim().replace(/[^a-zA-Z0-9_]/g, "");
      const label = $("fieldLabel").value.trim();
      const type = $("fieldTypeSelect").value;
      if (!key || !label) return;
      const field = { key, label, type };
      if (type === "buttons" || type === "dropdown") {
        field.options = $("fieldOptions").value.split(",").map(s => s.trim()).filter(Boolean);
      }
      if (type === "dropdown") field.allowCustom = $("fieldAllowCustom").checked;
      if (type === "text" || type === "number") field.placeholder = $("fieldPlaceholder").value.trim();
      draftFieldBuilder.push(field);
      renderFieldBuilderList();
      $("fieldKey").value = ""; $("fieldLabel").value = ""; $("fieldOptions").value = ""; $("fieldPlaceholder").value = "";
    };

    $("saveTemplateBtn").onclick = () => {
      const sec = $("tplSectionSelect").value;
      const title = $("tplTitle").value.trim();
      const tplStr = $("tplString").value.trim();
      if (!title || !tplStr) {
        $("tplStatus").textContent = "Add a title and a template sentence (fields are optional — leave empty for a one-click quick phrase).";
        $("tplStatus").className = "status-line err";
        return;
      }
      if (!templates[sec]) templates[sec] = [];
      templates[sec].push({ id: uid(), title, template: tplStr, fields: draftFieldBuilder });
      saveTemplates();
      draftFieldBuilder = [];
      $("tplTitle").value = ""; $("tplString").value = "";
      renderFieldBuilderList(); renderTemplateList(); renderBuilder();
      $("tplStatus").textContent = "Template saved.";
      $("tplStatus").className = "status-line ok";
    };
  }

  // ---------- modal ----------
  function openModal() { $("modalOverlay").style.display = "flex"; }
  function closeModal() { $("modalOverlay").style.display = "none"; }
  function showPane(which) {
    ["style", "teach", "templates"].forEach(p => {
      $("tab-" + p).className = "section-tab" + (p === which ? " active" : "");
      $("pane-" + p).style.display = p === which ? "block" : "none";
    });
  }

  function updateClock() {
    const now = new Date();
    const d = now.toLocaleDateString(undefined, { month: "2-digit", day: "2-digit", year: "numeric" });
    const t = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    $("clockMeta").innerHTML = `${d}<br>${t}`;
  }

  function init() {
    load();
    renderSectionTabs();
    renderBuilder();
    renderExampleList();
    renderTeachMeList();
    renderTemplateSectionSelect();
    renderTemplateList();
    wireTemplateBuilderForm();
    updateClock();
    setInterval(updateClock, 30000);

    $("draftBtn").onclick = draftNarrative;
    $("reviewBtn").onclick = reviewNarrative;
    $("copyBtn").onclick = () => {
      const box = $("draftBox");
      box.select();
      navigator.clipboard.writeText(box.value).then(() => {
        $("draftStatus").textContent = "Copied to clipboard.";
        $("draftStatus").className = "status-line ok";
      }).catch(() => {});
    };
    $("clearBtn").onclick = () => {
      if (confirm("Clear the current narrative draft and notes?")) {
        $("draftBox").value = ""; $("notesBox").value = ""; persistDraftState();
        $("reviewResults").innerHTML = "";
      }
    };
    $("saveArchiveBtn").onclick = () => saveCurrentToArchive(false);
    $("saveNewArchiveBtn").onclick = () => saveCurrentToArchive(true);
    $("notesBox").oninput = persistDraftState;
    $("draftBox").oninput = persistDraftState;

    $("archiveBtn").onclick = openArchive;
    $("closeArchive").onclick = closeArchive;
    $("archiveOverlay").onclick = (e) => { if (e.target.id === "archiveOverlay") closeArchive(); };

    $("settingsBtn").onclick = openModal;
    $("closeModal").onclick = closeModal;
    $("modalOverlay").onclick = (e) => { if (e.target.id === "modalOverlay") closeModal(); };
    $("tab-style").onclick = () => showPane("style");
    $("tab-teach").onclick = () => showPane("teach");
    $("tab-templates").onclick = () => showPane("templates");
    $("tplSectionSelect").onchange = renderTemplateList;

    $("addExampleBtn").onclick = () => {
      const val = $("newExampleBox").value.trim();
      if (!val) return;
      styleExamples.push(val);
      saveExamples();
      $("newExampleBox").value = "";
      renderExampleList();
    };

    $("addTeachMeBtn").onclick = () => {
      const val = $("newTeachMeBox").value.trim();
      if (!val) return;
      teachMeRules.push(val);
      saveTeachMe();
      $("newTeachMeBox").value = "";
      renderTeachMeList();
    };
  }

  document.addEventListener("DOMContentLoaded", init);
})();
