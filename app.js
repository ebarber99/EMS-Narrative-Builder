(function () {
  "use strict";

  const SECTIONS = [
    { key: "Dispatch", title: "Dispatch & Responding Units" },
    { key: "Arrival", title: "Arrival & Presentation" },
    { key: "History", title: "History of Event & Complaint" },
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

  const UNIT_OPTIONS = ["E1", "E3", "E5", "E7", "E9", "E10", "L1", "L2", "L4", "H1", "C4"];

  const RENDERING_CARE_ACTIONS = [
    { label: "O2 administration", value: "administering supplemental oxygen" },
    { label: "Oral glucose", value: "administering oral glucose" },
    { label: "Obtaining vital signs", value: "obtaining vital signs" },
    { label: "Cardiac monitor applied", value: "applying the cardiac monitor" },
    { label: "IV/vascular access attempted", value: "attempting vascular access" },
    { label: "Hemorrhage control", value: "controlling hemorrhage" },
    { label: "Spinal motion restriction", value: "applying spinal motion restriction" },
    { label: "Assisting ventilations", value: "assisting ventilations via BVM" },
    { label: "Splinting", value: "splinting the affected extremity" },
    { label: "CPR in progress", value: "performing CPR" },
    { label: "AED applied", value: "applying the AED" },
    { label: "Airway management", value: "managing the airway" }
  ];

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  const $ = (id) => document.getElementById(id);
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function joinList(arr) {
    const a = arr.filter(Boolean);
    if (!a.length) return "";
    if (a.length === 1) return a[0];
    if (a.length === 2) return a[0] + " and " + a[1];
    return a.slice(0, -1).join(", ") + ", and " + a[a.length - 1];
  }
  function ensurePeriod(s) {
    s = (s || "").trim();
    if (!s) return "";
    return /[.!?]$/.test(s) ? s : s + ".";
  }
  function showToast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 250); }, 2600);
  }

  // ---------- persisted state ----------
  let runData = { units: [], mutualAid: "Atlantic BLS", facility: "", dispatchReason: "" };
  let narrativeBlocks = {};       // sectionKey -> text
  let lastGenerated = {};         // sectionKey -> last auto-generated text (to detect hand-edits before overwrite)
  let sectionState = {};          // sectionKey -> builder state object
  let teachMeRules = [];
  let styleExamples = [];
  let archive = [];
  let activeSection = SECTIONS[0].key;
  let currentPreviewEl = null;

  function load() {
    try { runData = JSON.parse(localStorage.getItem("ems-rundata")) || runData; } catch (e) {}
    try { narrativeBlocks = JSON.parse(localStorage.getItem("ems-narrative-blocks")) || {}; } catch (e) { narrativeBlocks = {}; }
    try { lastGenerated = JSON.parse(localStorage.getItem("ems-last-generated")) || {}; } catch (e) { lastGenerated = {}; }
    try { sectionState = JSON.parse(localStorage.getItem("ems-section-state")) || {}; } catch (e) { sectionState = {}; }
    try { teachMeRules = JSON.parse(localStorage.getItem("ems-teach-me")) || null; } catch (e) { teachMeRules = null; }
    if (!teachMeRules) { teachMeRules = DEFAULT_TEACH_ME.slice(); saveTeachMe(); }
    try { styleExamples = JSON.parse(localStorage.getItem("ems-style-examples")) || []; } catch (e) { styleExamples = []; }
    try { archive = JSON.parse(localStorage.getItem("ems-archive")) || []; } catch (e) { archive = []; }
    $("notesBox").value = localStorage.getItem("ems-current-notes") || "";
  }
  function saveRunData() { localStorage.setItem("ems-rundata", JSON.stringify(runData)); renderRunDataStrip(); }
  function saveBlocks() { localStorage.setItem("ems-narrative-blocks", JSON.stringify(narrativeBlocks)); }
  function saveLastGenerated() { localStorage.setItem("ems-last-generated", JSON.stringify(lastGenerated)); }
  function saveSectionState() { localStorage.setItem("ems-section-state", JSON.stringify(sectionState)); }
  function saveTeachMe() { localStorage.setItem("ems-teach-me", JSON.stringify(teachMeRules)); }
  function saveExamples() { localStorage.setItem("ems-style-examples", JSON.stringify(styleExamples)); }
  function saveArchive() { localStorage.setItem("ems-archive", JSON.stringify(archive)); }
  function saveNotes() { localStorage.setItem("ems-current-notes", $("notesBox").value); }

  function getState(key) {
    if (!sectionState[key]) sectionState[key] = {};
    return sectionState[key];
  }

  // ---------- generic field renderers ----------
  // Pure chip group. `options` items are string or {label,value}. Calls onChange(newValue) and lets caller re-render.
  function buttonsRow(container, opts) {
    const { label, options, multi, value, onChange } = opts;
    const row = document.createElement("div");
    row.className = "field-row";
    if (label) {
      const lbl = document.createElement("span");
      lbl.className = "field-label";
      lbl.textContent = label;
      row.appendChild(lbl);
    }
    const group = document.createElement("div");
    group.className = "choice-group";
    options.forEach(opt => {
      const oLabel = typeof opt === "string" ? opt : opt.label;
      const oVal = typeof opt === "string" ? opt : opt.value;
      const isSel = multi ? (value || []).includes(oVal) : value === oVal;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "choice-btn" + (isSel ? " selected" : "");
      b.textContent = oLabel;
      b.onclick = () => {
        if (multi) {
          let arr = (value || []).slice();
          arr = arr.includes(oVal) ? arr.filter(v => v !== oVal) : arr.concat([oVal]);
          onChange(arr);
        } else {
          onChange(value === oVal ? null : oVal);
        }
      };
      group.appendChild(b);
    });
    row.appendChild(group);
    container.appendChild(row);
  }

  // Single boolean toggle chip.
  function toggleChip(container, opts) {
    const { label, checked, onChange } = opts;
    const row = document.createElement("div");
    row.className = "field-row";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "choice-btn" + (checked ? " selected" : "");
    b.textContent = label;
    b.onclick = () => onChange(!checked);
    row.appendChild(b);
    container.appendChild(row);
  }

  // Free text input. Updates live without a full re-render (preserves focus).
  function textRow(container, opts) {
    const { label, value, placeholder, onInput } = opts;
    const row = document.createElement("div");
    row.className = "field-row";
    if (label) {
      const lbl = document.createElement("span");
      lbl.className = "field-label";
      lbl.textContent = label;
      row.appendChild(lbl);
    }
    const inp = document.createElement("input");
    inp.type = "text";
    inp.value = value || "";
    inp.placeholder = placeholder || "";
    inp.oninput = () => onInput(inp.value);
    row.appendChild(inp);
    container.appendChild(row);
  }

  // Quick buttons + optional dropdown + a free-typed box, all writing into one field.
  // Buttons/dropdown are discrete clicks (onChange, full rerender is fine).
  // The typed box fires on every keystroke, so it must NEVER trigger a full rerender —
  // it uses onTextInput (lightweight state update) and, only if needed, onTextBlur
  // (a rerender once the person stops typing, e.g. to reveal fields that depend on it).
  function quickFillTextRow(container, opts) {
    const { label, quickOptions, dropdownOptions, value, placeholder, onChange, onTextInput, onTextBlur } = opts;
    const row = document.createElement("div");
    row.className = "field-row";
    if (label) {
      const lbl = document.createElement("span");
      lbl.className = "field-label";
      lbl.textContent = label;
      row.appendChild(lbl);
    }
    if (quickOptions && quickOptions.length) {
      const group = document.createElement("div");
      group.className = "choice-group";
      group.style.marginBottom = "8px";
      quickOptions.forEach(opt => {
        const oLabel = typeof opt === "string" ? opt : opt.label;
        const oVal = typeof opt === "string" ? opt : opt.value;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "choice-btn" + (value === oVal ? " selected" : "");
        b.textContent = oLabel;
        b.onclick = () => onChange(oVal);
        group.appendChild(b);
      });
      row.appendChild(group);
    }
    if (dropdownOptions && dropdownOptions.length) {
      const sel = document.createElement("select");
      sel.style.marginBottom = "8px";
      const blank = document.createElement("option");
      blank.value = ""; blank.textContent = "— more options —";
      sel.appendChild(blank);
      dropdownOptions.forEach(opt => {
        const oLabel = typeof opt === "string" ? opt : opt.label;
        const oVal = typeof opt === "string" ? opt : opt.value;
        const o = document.createElement("option");
        o.value = oVal; o.textContent = oLabel;
        sel.appendChild(o);
      });
      sel.onchange = () => { if (sel.value) onChange(sel.value); };
      row.appendChild(sel);
    }
    const inp = document.createElement("input");
    inp.type = "text";
    inp.value = value || "";
    inp.placeholder = placeholder || "type your own...";
    inp.oninput = () => { (onTextInput || onChange)(inp.value); };
    if (onTextBlur) inp.onblur = () => onTextBlur(inp.value);
    row.appendChild(inp);
    container.appendChild(row);
  }

  function dynamicUnitOptions() {
    // responding units selected on Dispatch, offered as source/actor buttons elsewhere
    return runData.units.slice();
  }

  const SCENE_TYPE_QUICK = [
    { label: "Private residence", value: "a private residence" },
    { label: "Street/roadway", value: "a street/roadway" },
    { label: "Workplace", value: "a workplace" },
    { label: "Health care office", value: "a health care office" },
    { label: "Urgent care clinic", value: "an urgent care clinic" }
  ];
  const SCENE_TYPE_DROPDOWN = [
    { label: "Nursing home/skilled nursing facility", value: "a nursing home/skilled nursing facility" },
    { label: "Assisted living facility", value: "an assisted living facility" },
    { label: "School", value: "a school" },
    { label: "Restaurant/bar", value: "a restaurant/bar" },
    { label: "Retail store", value: "a retail store" },
    { label: "Public building", value: "a public building" },
    { label: "Parking lot", value: "a parking lot" },
    { label: "Park/outdoor public space", value: "a park/outdoor public space" },
    { label: "Construction/industrial site", value: "a construction/industrial site" },
    { label: "Hotel/motel", value: "a hotel/motel" },
    { label: "Place of worship", value: "a place of worship" },
    { label: "Correctional facility", value: "a correctional facility" },
    { label: "Airport/transit station", value: "an airport/transit station" },
    { label: "Sporting event/stadium venue", value: "a sporting event/stadium venue" },
    { label: "Farm/agricultural site", value: "a farm/agricultural site" },
    { label: "Recreational facility/gym", value: "a recreational facility/gym" }
  ];
  const SUBLOCATION_MAP = {
    "a private residence": ["Kitchen", "Bedroom", "Bathroom", "Living room", "Garage", "Basement", "Stairwell", "Hallway", "Front yard/outside"],
    "a street/roadway": ["Travel lane", "Shoulder/roadside", "Intersection", "Crosswalk/sidewalk", "Median"],
    "a workplace": ["Office", "Warehouse/production floor", "Break room", "Restroom", "Loading dock", "Parking lot"],
    "a health care office": ["Exam room", "Waiting room", "Lobby", "Procedure room"],
    "an urgent care clinic": ["Exam room", "Waiting room", "Lobby", "Procedure room"],
    "a nursing home/skilled nursing facility": ["Resident room", "Common area/dayroom", "Dining room", "Bathroom", "Hallway"],
    "an assisted living facility": ["Resident room", "Common area/dayroom", "Dining room", "Bathroom", "Hallway"],
    "a school": ["Classroom", "Gymnasium", "Cafeteria", "Hallway", "Athletic field", "Playground"]
  };

  const MVC_ROLE_MAP = { "Driver": "driver", "Front passenger": "front passenger", "Rear passenger": "rear passenger", "Pedestrian struck": "pedestrian struck by the vehicle", "Motorcyclist": "motorcyclist", "Bicyclist": "bicyclist" };
  const MVC_RESTRAINT_MAP = { "Seatbelt (lap/shoulder)": "restrained", "Unrestrained": "unrestrained", "Child safety seat": "restrained in a child safety seat as", "Unknown": "" };
  const MVC_EXTRICATION_MAP = { "Self-extricated": "self-extricating", "Extricated by fire crews": "being extricated by fire crews", "Extricated by fire crews using the jaws of life": "being extricated by fire crews using the jaws of life", "Found already out of vehicle": "being found already out of the vehicle" };
  const MVC_IMPACT_MAP = { "rollover": "rolled over", "head-on collision": "was struck head-on", "side-impact/T-bone": "was struck on the side", "rear-end collision": "was rear-ended" };
  const MVC_ENTRAP_METHOD_MAP = { "jaws of life": "with the jaws of life", "manual extrication": "via manual extrication", "other tool": "using extrication tools" };

  function assembleMvcFragments(mvc, position) {
    if (!mvc || (!mvc.role && !mvc.vehicleType)) return [];
    const frags = [];
    const vehicleType = mvc.vehicleType || "vehicle";
    const restraintAdj = mvc.restraint ? MVC_RESTRAINT_MAP[mvc.restraint] : "";
    const role = mvc.role ? MVC_ROLE_MAP[mvc.role] : "occupant";
    const posPhrase = position || "found on scene";

    if (mvc.vehicles) frags.push(`${mvc.vehicles} vehicle(s) were involved in the collision.`);

    if (mvc.ejected) {
      const ejectPoint = mvc.ejectionPoint || "the vehicle";
      const impactPhrase = mvc.impactType ? MVC_IMPACT_MAP[mvc.impactType] : "was involved in an impact";
      frags.push(`Pt was ${restraintAdj ? restraintAdj + " " : ""}${role} of ${vehicleType} who was ejected through the ${ejectPoint} after the vehicle ${impactPhrase}, found ${posPhrase}.`);
    } else {
      const extricationPhrase = mvc.extricationMethod ? MVC_EXTRICATION_MAP[mvc.extricationMethod] : "extrication";
      frags.push(`Pt was ${restraintAdj ? restraintAdj + " " : ""}${role} of ${vehicleType}, found ${posPhrase} after ${extricationPhrase}.`);
    }

    if (mvc.damageSeverity) {
      let dmg = `${vehicleType} sustained ${mvc.damageSeverity.toLowerCase()} damage`;
      if (mvc.intrusion && mvc.intrusionLocation) dmg += ` with intrusion into the ${mvc.intrusionLocation} compartment`;
      frags.push(dmg + ".");
    }
    if (mvc.airbags && mvc.airbags.length) {
      if (mvc.airbags.includes("None deployed") && mvc.airbags.length === 1) {
        frags.push("No airbags deployed.");
      } else {
        const list = mvc.airbags.filter(a => a !== "None deployed").map(a => a === "Front deployed" ? "front airbags" : "side airbags");
        if (list.length) frags.push(`${joinList(list)} deployed.`);
      }
    }
    if (mvc.entrapment) {
      let ent = `Pt was entrapped, requiring approximately ${mvc.extricationTime || "[time]"} minutes for extrication`;
      if (mvc.entrapmentMethod) ent += ` ${MVC_ENTRAP_METHOD_MAP[mvc.entrapmentMethod]}`;
      frags.push(ent + ".");
    }
    if (mvc.estimatedSpeed) frags.push(`Estimated vehicle speed at time of impact was reported as ${mvc.estimatedSpeed}.`);
    if (mvc.additionalFindings) frags.push(ensurePeriod(mvc.additionalFindings));
    return frags;
  }

  function assembleChestPainSentence(s) {
    if (!s.cpRadiation && !s.cpScale && !s.cpOnset && !s.chestPainMinutes && !s.chestPainTime && !s.cpRelief) return null;
    const radiation = s.cpRadiation === "radiating" ? `radiating to ${s.cpRadiatesTo || "[location]"}` : (s.cpRadiation === "non-radiating" ? "non-radiating" : "");
    let sentence = "Pt reports " + (radiation ? radiation + " " : "") + "chest pain";
    if (s.cpScale) sentence += ` ${s.cpScale}/10`;
    const timing = [];
    if (s.cpOnset) timing.push(`${s.cpOnset} onset`);
    if (s.chestPainMode === "duration" && s.chestPainMinutes) timing.push(`${s.chestPainMinutes} min ago`);
    if (s.chestPainMode === "since" && s.chestPainTime) timing.push(`since ${s.chestPainTime}`);
    if (timing.length) sentence += `, ${timing.join(" ")}`;
    if (s.cpRelief) {
      const meds = (s.cpReliefMeds || []).slice();
      if (s.cpReliefMedsCustom) meds.push(s.cpReliefMedsCustom);
      const joiner = s.cpRelief === "none" ? " or " : " and ";
      const medsPhrase = meds.length ? meds.join(joiner) : "[medication]";
      const reliefWord = s.cpRelief === "none" ? "no relief" : (s.cpRelief === "partial" ? "partial relief" : "full relief");
      sentence += `, with ${reliefWord} from ${medsPhrase}`;
    }
    return sentence + ".";
  }

  // ---------- section definitions ----------
  const SECTION_DEFS = {

    Dispatch: {
      renderTab(container, ctx) {
        const s = getState("Dispatch");
        buttonsRow(container, { label: "Your unit", options: ["Medic 1", "Medic 2", "Medic 3"], value: s.ownUnit, onChange: v => { s.ownUnit = v; ctx.rerender(); } });
        buttonsRow(container, { label: "Assisting engine(s) / unit(s)", options: UNIT_OPTIONS, multi: true, value: s.units || [], onChange: v => { s.units = v; ctx.rerender(); } });
        textRow(container, { label: "Mutual aid company", value: s.mutualAid !== undefined ? s.mutualAid : "Atlantic BLS", onInput: v => { s.mutualAid = v; ctx.refreshPreview(); } });
        quickFillTextRow(container, {
          label: "Dispatch reason",
          quickOptions: ["chest pain", "difficulty breathing", "a cardiac arrest", "a seizure"],
          dropdownOptions: ["a fall", "abdominal pain", "an allergic reaction", "altered mental status", "a syncopal episode", "a possible overdose", "a psychiatric emergency", "a traumatic injury", "a sick person", "a tachycardic patient", "a motor vehicle collision"],
          value: s.reason,
          onChange: v => { s.reason = v; ctx.rerender(); },
          onTextInput: v => { s.reason = v; ctx.refreshPreview(); }
        });
      },
      assemble(ctx) {
        const s = getState("Dispatch");
        const own = s.ownUnit || "[your unit]";
        const units = (s.units && s.units.length) ? joinList(s.units) : "[assisting units]";
        const mutual = (s.mutualAid !== undefined ? s.mutualAid : "Atlantic BLS").trim() || "[mutual aid]";
        const reason = (s.reason || "").trim() || "[dispatch reason]";
        return `${own} disp with ${units} and ${mutual} for report of ${reason}.`;
      },
      onInsert() {
        const s = getState("Dispatch");
        runData.units = (s.units || []).slice();
        runData.mutualAid = s.mutualAid !== undefined ? s.mutualAid : "Atlantic BLS";
        runData.dispatchReason = (s.reason || "").trim();
        saveRunData();
      }
    },

    Arrival: {
      renderTab(container, ctx) {
        const s = getState("Arrival");
        if (!s.unitActions) s.unitActions = [];
        if (!s.draft) s.draft = { unit: null, mode: null, actions: [] };
        if (!s.mvc) s.mvc = { airbags: [] };

        quickFillTextRow(container, {
          label: "Scene type", quickOptions: SCENE_TYPE_QUICK, dropdownOptions: SCENE_TYPE_DROPDOWN,
          value: s.sceneType, onChange: v => { s.sceneType = v; s.subLocation = ""; ctx.rerender(); },
          onTextInput: v => { s.sceneType = v; ctx.refreshPreview(); }
        });

        const subOptions = SUBLOCATION_MAP[s.sceneType];
        if (subOptions) {
          buttonsRow(container, { label: "Where in the scene", options: subOptions, value: s.subLocation, onChange: v => { s.subLocation = v; ctx.rerender(); } });
        } else if (s.sceneType) {
          textRow(container, { label: "Where in the scene (optional)", value: s.subLocation, placeholder: "e.g. near the bar", onInput: v => { s.subLocation = v; ctx.refreshPreview(); } });
        }

        buttonsRow(container, { label: "Scene safety", options: ["safe on arrival", "made safe by law enforcement prior to arrival", "staged until scene was secured"], value: s.sceneSafety, onChange: v => { s.sceneSafety = v; ctx.rerender(); } });

        toggleChip(container, { label: "This is a motor vehicle collision", checked: !!s.mvcOn, onChange: v => { s.mvcOn = v; ctx.rerender(); } });

        buttonsRow(container, { label: "Position found", options: [
          { label: "Sitting", value: "sitting" }, { label: "Standing", value: "standing" },
          { label: "Supine", value: "supine" }, { label: "Prone", value: "prone" },
          { label: "Left lateral", value: "in the left lateral position" }, { label: "Right lateral", value: "in the right lateral position" },
          { label: "Position of comfort", value: "in a position of comfort" }
        ], value: s.position, onChange: v => { s.position = v; ctx.rerender(); } });

        if (!s.mvcOn) {
          buttonsRow(container, { label: "Distress level", options: [
            { label: "No apparent distress", value: "no apparent distress" }, { label: "Mild respiratory distress", value: "mild respiratory distress" },
            { label: "Moderate respiratory distress", value: "moderate respiratory distress" }, { label: "Severe respiratory distress", value: "severe respiratory distress" }
          ], value: s.distress, onChange: v => { s.distress = v; ctx.rerender(); } });
        }

        if (s.mvcOn) {
          const mvc = s.mvc;
          const mvcBox = document.createElement("div");
          mvcBox.className = "repeat-group";
          const mvcTitle = document.createElement("div");
          mvcTitle.className = "repeat-group-title";
          mvcTitle.textContent = "Motor vehicle collision details";
          mvcBox.appendChild(mvcTitle);

          buttonsRow(mvcBox, { label: "Vehicles involved", options: ["1", "2", "3+"], value: mvc.vehicles, onChange: v => { mvc.vehicles = v; ctx.rerender(); } });
          buttonsRow(mvcBox, { label: "Pt's role", options: Object.keys(MVC_ROLE_MAP), value: mvc.role, onChange: v => { mvc.role = v; ctx.rerender(); } });
          quickFillTextRow(mvcBox, { label: "Vehicle type", quickOptions: ["Sedan", "SUV", "Pickup truck", "Van", "Motorcycle", "Commercial/box truck", "Bus"], value: mvc.vehicleType, onChange: v => { mvc.vehicleType = v; ctx.rerender(); }, onTextInput: v => { mvc.vehicleType = v; ctx.refreshPreview(); } });
          buttonsRow(mvcBox, { label: "Restraint", options: Object.keys(MVC_RESTRAINT_MAP), value: mvc.restraint, onChange: v => { mvc.restraint = v; ctx.rerender(); } });

          toggleChip(mvcBox, { label: "Pt was ejected", checked: !!mvc.ejected, onChange: v => { mvc.ejected = v; ctx.rerender(); } });
          if (mvc.ejected) {
            buttonsRow(mvcBox, { label: "Ejected through", options: ["windshield", "rear window", "side window", "driver door", "passenger door"], value: mvc.ejectionPoint, onChange: v => { mvc.ejectionPoint = v; ctx.rerender(); } });
            buttonsRow(mvcBox, { label: "Vehicle impact", options: Object.keys(MVC_IMPACT_MAP), value: mvc.impactType, onChange: v => { mvc.impactType = v; ctx.rerender(); } });
          } else {
            buttonsRow(mvcBox, { label: "Extrication", options: Object.keys(MVC_EXTRICATION_MAP), value: mvc.extricationMethod, onChange: v => { mvc.extricationMethod = v; ctx.rerender(); } });
          }

          buttonsRow(mvcBox, { label: "Damage severity", options: ["Minor", "Moderate", "Severe", "Vehicle totaled"], value: mvc.damageSeverity, onChange: v => { mvc.damageSeverity = v; ctx.rerender(); } });
          buttonsRow(mvcBox, { label: "Airbags", multi: true, options: ["Front deployed", "Side deployed", "None deployed"], value: mvc.airbags || [], onChange: v => { mvc.airbags = v; ctx.rerender(); } });

          toggleChip(mvcBox, { label: "Intrusion into passenger compartment", checked: !!mvc.intrusion, onChange: v => { mvc.intrusion = v; ctx.rerender(); } });
          if (mvc.intrusion) {
            buttonsRow(mvcBox, { label: "Intrusion location", options: ["driver", "passenger", "roof", "other"], value: mvc.intrusionLocation, onChange: v => { mvc.intrusionLocation = v; ctx.rerender(); } });
          }
          toggleChip(mvcBox, { label: "Pt was entrapped", checked: !!mvc.entrapment, onChange: v => { mvc.entrapment = v; ctx.rerender(); } });
          if (mvc.entrapment) {
            buttonsRow(mvcBox, { label: "Extrication method", options: Object.keys(MVC_ENTRAP_METHOD_MAP), value: mvc.entrapmentMethod, onChange: v => { mvc.entrapmentMethod = v; ctx.rerender(); } });
            textRow(mvcBox, { label: "Extrication time (minutes)", value: mvc.extricationTime, placeholder: "e.g. 15", onInput: v => { mvc.extricationTime = v; ctx.refreshPreview(); } });
          }
          textRow(mvcBox, { label: "Estimated speed (optional)", value: mvc.estimatedSpeed, placeholder: "e.g. 40 mph per bystander", onInput: v => { mvc.estimatedSpeed = v; ctx.refreshPreview(); } });
          textRow(mvcBox, { label: "Additional scene/patient findings — paint the picture", value: mvc.additionalFindings, placeholder: "e.g. unresponsive with agonal respirations", onInput: v => { mvc.additionalFindings = v; ctx.refreshPreview(); } });

          container.appendChild(mvcBox);
        }

        const group = document.createElement("div");
        group.className = "repeat-group";
        const title = document.createElement("div");
        title.className = "repeat-group-title";
        title.textContent = "Unit actions on arrival";
        group.appendChild(title);

        if (!runData.units.length) {
          const hint = document.createElement("div");
          hint.className = "empty-hint";
          hint.textContent = "Tip: insert the Dispatch section first and these become buttons. For now, type the unit:";
          group.appendChild(hint);
          textRow(group, { label: "Which unit", value: s.draft.unit, placeholder: "e.g. E3", onInput: v => { s.draft.unit = v; } });
        } else {
          buttonsRow(group, { label: "Which unit", options: runData.units, value: s.draft.unit, onChange: v => { s.draft.unit = v; ctx.rerender(); } });
        }
        buttonsRow(group, { label: "Action", options: [{ label: "Assessing patient", value: "assessing" }, { label: "Rendering care", value: "rendering" }], value: s.draft.mode, onChange: v => { s.draft.mode = v; ctx.rerender(); } });
        if (s.draft.mode === "rendering") {
          buttonsRow(group, { label: "Specific actions (select any)", options: RENDERING_CARE_ACTIONS.map(a => ({ label: a.label, value: a.label })), multi: true, value: s.draft.actions || [], onChange: v => { s.draft.actions = v; ctx.rerender(); } });
        }
        const addBtn = document.createElement("button");
        addBtn.className = "btn btn-ghost btn-sm";
        addBtn.textContent = "Add unit action";
        addBtn.onclick = () => {
          if (!s.draft.unit || !s.draft.mode) {
            showToast(!s.draft.unit ? "Pick or type a unit first." : "Pick assessing or rendering care first.");
            return;
          }
          s.unitActions.push({ id: uid(), unit: s.draft.unit, mode: s.draft.mode, actions: (s.draft.actions || []).slice() });
          s.draft = { unit: null, mode: null, actions: [] };
          ctx.rerender();
        };
        group.appendChild(addBtn);

        s.unitActions.forEach(inst => {
          const row = document.createElement("div");
          row.className = "repeat-instance";
          const actionText = inst.mode === "assessing" ? "assessing the patient" :
            "rendering care, " + joinList(RENDERING_CARE_ACTIONS.filter(a => (inst.actions || []).includes(a.label)).map(a => a.value));
          row.innerHTML = `<span class="txt">${escapeHtml(inst.unit)} was ${escapeHtml(actionText)} upon Medic 1 arrival.</span>`;
          const del = document.createElement("button");
          del.className = "del-btn"; del.textContent = "✕";
          del.onclick = () => { s.unitActions = s.unitActions.filter(i => i.id !== inst.id); ctx.rerender(); };
          row.appendChild(del);
          group.appendChild(row);
        });

        container.appendChild(group);
      },
      assemble() {
        const s = getState("Arrival");
        const frags = [];
        if (s.sceneType) {
          frags.push(`Incident occurred at ${s.sceneType}${s.subLocation ? `, in the ${s.subLocation.toLowerCase()}` : ""}.`);
        }
        if (s.sceneSafety) frags.push(`Scene was ${s.sceneSafety}.`);

        if (s.mvcOn && s.mvc && (s.mvc.role || s.mvc.vehicleType)) {
          frags.push(...assembleMvcFragments(s.mvc, s.position));
        } else if (s.position) {
          let sentence = `Pt found ${s.position}`;
          if (s.distress) sentence += `, in ${s.distress}`;
          frags.push(sentence + ".");
        }
        (s.unitActions || []).forEach(inst => {
          const actionText = inst.mode === "assessing" ? "assessing the patient" :
            "rendering care, " + joinList(RENDERING_CARE_ACTIONS.filter(a => (inst.actions || []).includes(a.label)).map(a => a.value));
          frags.push(`${inst.unit} was ${actionText} upon Medic 1 arrival.`);
        });
        return frags.join(" ");
      }
    },

    History: {
      renderTab(container, ctx) {
        const s = getState("History");
        if (!s.entries) s.entries = [];
        if (!s.draft) s.draft = { source: null, text: "" };

        const group = document.createElement("div");
        group.className = "repeat-group";
        const title = document.createElement("div");
        title.className = "repeat-group-title";
        title.textContent = "Reported history";
        group.appendChild(title);

        const sourceOptions = ["Pt", "Family", "Bystanders"].concat(dynamicUnitOptions()).concat(["Health care provider on scene", "Visiting RN"]);
        buttonsRow(group, { label: "Source", options: sourceOptions, value: s.draft.source, onChange: v => { s.draft.source = v; ctx.rerender(); } });
        textRow(group, { label: "What was reported", value: s.draft.text, placeholder: "e.g. no recent illness or injury, normal day prior to onset", onInput: v => { s.draft.text = v; } });
        const addBtn = document.createElement("button");
        addBtn.className = "btn btn-ghost btn-sm";
        addBtn.textContent = "Add";
        addBtn.onclick = () => {
          if (!s.draft.source || !s.draft.text.trim()) {
            showToast(!s.draft.source ? "Pick a source first." : "Type what was reported first.");
            return;
          }
          s.entries.push({ id: uid(), source: s.draft.source, text: s.draft.text.trim() });
          s.draft = { source: null, text: "" };
          ctx.rerender();
        };
        group.appendChild(addBtn);
        s.entries.forEach(e => {
          const row = document.createElement("div");
          row.className = "repeat-instance";
          row.innerHTML = `<span class="txt">${escapeHtml(e.source)} reports ${escapeHtml(e.text)}.</span>`;
          const del = document.createElement("button");
          del.className = "del-btn"; del.textContent = "✕";
          del.onclick = () => { s.entries = s.entries.filter(x => x.id !== e.id); ctx.rerender(); };
          row.appendChild(del);
          group.appendChild(row);
        });
        container.appendChild(group);

        quickFillTextRow(container, {
          label: "Chief complaint",
          dropdownOptions: ["chest pain", "difficulty breathing", "a seizure", "altered mental status", "abdominal pain", "an allergic reaction", "a fall", "a syncopal episode", "a possible overdose", "a psychiatric emergency", "a traumatic injury", "a sick person", "a motor vehicle collision"],
          value: s.complaint,
          onChange: v => { s.complaint = v; ctx.rerender(); },
          onTextInput: v => { s.complaint = v; ctx.refreshPreview(); },
          onTextBlur: () => ctx.rerender()
        });

        const cx = (s.complaint || "").toLowerCase();
        if (cx.includes("seizure")) {
          textRow(container, { label: "Seizure duration (minutes)", value: s.seizureMinutes, placeholder: "e.g. 7", onInput: v => { s.seizureMinutes = v; ctx.refreshPreview(); } });
        } else if (cx.includes("chest pain")) {
          buttonsRow(container, { label: "Radiation", options: [{ label: "Non-radiating", value: "non-radiating" }, { label: "Radiating", value: "radiating" }], value: s.cpRadiation, onChange: v => { s.cpRadiation = v; ctx.rerender(); } });
          if (s.cpRadiation === "radiating") {
            textRow(container, { label: "Radiates to", value: s.cpRadiatesTo, placeholder: "e.g. left arm", onInput: v => { s.cpRadiatesTo = v; ctx.refreshPreview(); } });
          }
          textRow(container, { label: "Pain scale (0-10)", value: s.cpScale, placeholder: "e.g. 8", onInput: v => { s.cpScale = v; ctx.refreshPreview(); } });
          buttonsRow(container, { label: "Onset", options: [{ label: "Sudden", value: "sudden" }, { label: "Gradual", value: "gradual" }], value: s.cpOnset, onChange: v => { s.cpOnset = v; ctx.rerender(); } });
          buttonsRow(container, { label: "Timing", options: [{ label: "Duration", value: "duration" }, { label: "Since a specific time", value: "since" }], value: s.chestPainMode, onChange: v => { s.chestPainMode = v; ctx.rerender(); } });
          if (s.chestPainMode === "duration") {
            textRow(container, { label: "Minutes", value: s.chestPainMinutes, placeholder: "e.g. 30", onInput: v => { s.chestPainMinutes = v; ctx.refreshPreview(); } });
          } else if (s.chestPainMode === "since") {
            textRow(container, { label: "Since (time)", value: s.chestPainTime, placeholder: "e.g. 1530", onInput: v => { s.chestPainTime = v; ctx.refreshPreview(); } });
          }
          buttonsRow(container, { label: "Relief", options: [{ label: "No relief", value: "none" }, { label: "Partial relief", value: "partial" }, { label: "Full relief", value: "full" }], value: s.cpRelief, onChange: v => { s.cpRelief = v; ctx.rerender(); } });
          if (s.cpRelief) {
            buttonsRow(container, { label: "From", multi: true, options: [{ label: "Aspirin", value: "Aspirin" }, { label: "Nitro", value: "nitro" }], value: s.cpReliefMeds || [], onChange: v => { s.cpReliefMeds = v; ctx.rerender(); } });
            textRow(container, { label: "Other medication (optional)", value: s.cpReliefMedsCustom, onInput: v => { s.cpReliefMedsCustom = v; ctx.refreshPreview(); } });
          }
        } else if (cx.includes("difficulty breathing")) {
          buttonsRow(container, { label: "Onset", options: [{ label: "Sudden", value: "sudden" }, { label: "Gradual", value: "gradual" }], value: s.breathingOnset, onChange: v => { s.breathingOnset = v; ctx.rerender(); } });
        } else if (cx.includes("altered mental status")) {
          textRow(container, { label: "Baseline mental status", value: s.amsBaseline, onInput: v => { s.amsBaseline = v; ctx.refreshPreview(); } });
          textRow(container, { label: "Current presentation", value: s.amsCurrent, onInput: v => { s.amsCurrent = v; ctx.refreshPreview(); } });
        }

        textRow(container, { label: "Last known well (optional)", value: s.lkw, placeholder: "e.g. 2200 per family", onInput: v => { s.lkw = v; ctx.refreshPreview(); } });
        textRow(container, { label: "Pertinent history (meds, allergies, PMH)", value: s.pmh, onInput: v => { s.pmh = v; ctx.refreshPreview(); } });
      },
      assemble() {
        const s = getState("History");
        const frags = [];
        (s.entries || []).forEach(e => frags.push(`${e.source} reports ${e.text}.`));
        const cx = (s.complaint || "").toLowerCase();
        if (cx.includes("chest pain")) {
          const cpSentence = assembleChestPainSentence(s);
          frags.push(cpSentence || `Pt's chief complaint is ${s.complaint}.`);
        } else {
          if (s.complaint) frags.push(`Pt's chief complaint is ${s.complaint}.`);
          if (cx.includes("seizure") && s.seizureMinutes) frags.push(`Seizure activity lasted approximately ${s.seizureMinutes} minutes.`);
          if (cx.includes("difficulty breathing") && s.breathingOnset) frags.push(`Difficulty breathing of ${s.breathingOnset} onset.`);
          if (cx.includes("altered mental status") && s.amsBaseline && s.amsCurrent) frags.push(`Pt's baseline mental status is ${s.amsBaseline}; currently presenting as ${s.amsCurrent}.`);
        }
        if (s.lkw) frags.push(`Pt last known well at ${s.lkw}.`);
        if (s.pmh) frags.push(`Pertinent medical history includes ${s.pmh}.`);
        return frags.join(" ");
      }
    },

    Assessment: {
      renderTab(container, ctx) {
        const s = getState("Assessment");
        if (!s.skin) s.skin = {};
        if (!s.headFace) s.headFace = { findings: [] };
        if (!s.speechNeuro) s.speechNeuro = { findings: [] };
        if (!s.eyes) s.eyes = {};

        function regionBox(titleText) {
          const box = document.createElement("div");
          box.className = "repeat-group";
          const t = document.createElement("div");
          t.className = "repeat-group-title";
          t.textContent = titleText;
          box.appendChild(t);
          container.appendChild(box);
          return box;
        }

        // Skin
        const skinBox = regionBox("Skin");
        const skinPreset = document.createElement("button");
        skinPreset.className = "choice-btn"; skinPreset.textContent = "PWD (pink, warm, dry)";
        skinPreset.style.marginBottom = "10px";
        skinPreset.onclick = () => { s.skin = { color: "pink", moisture: "dry", temp: "warm" }; ctx.rerender(); };
        skinBox.appendChild(skinPreset);
        buttonsRow(skinBox, { label: "Color", options: ["pink", "pale", "cyanotic", "flushed", "jaundiced"], value: s.skin.color, onChange: v => { s.skin.color = v; ctx.rerender(); } });
        buttonsRow(skinBox, { label: "Moisture", options: ["dry", "diaphoretic", "clammy"], value: s.skin.moisture, onChange: v => { s.skin.moisture = v; ctx.rerender(); } });
        buttonsRow(skinBox, { label: "Temperature", options: ["warm", "hot", "cool", "cold"], value: s.skin.temp, onChange: v => { s.skin.temp = v; ctx.rerender(); } });

        // Head/Face
        const hfBox = regionBox("Head/Face");
        toggleChip(hfBox, { label: "Normal — no trauma/swelling/bruising/droop", checked: !!s.headFace.normal, onChange: v => { s.headFace = { normal: v, findings: [] }; ctx.rerender(); } });
        buttonsRow(hfBox, { label: "Findings (select any)", multi: true, options: ["Signs of trauma", "Swelling", "Bruising", "Bleeding", "Facial droop"], value: s.headFace.findings, onChange: v => { s.headFace = { normal: false, findings: v }; ctx.rerender(); } });

        // Speech & Neuro Screen
        const snBox = regionBox("Speech & Neuro Screen");
        toggleChip(snBox, { label: "Normal — no speech deficits", checked: !!s.speechNeuro.normal, onChange: v => { s.speechNeuro = { normal: v, findings: [] }; ctx.rerender(); } });
        buttonsRow(snBox, { label: "Findings (select any)", multi: true, options: ["Slurred speech", "Difficulty speaking", "Difficulty finding words", "Difficulty swallowing"], value: s.speechNeuro.findings, onChange: v => { s.speechNeuro = { normal: false, findings: v }; ctx.rerender(); } });

        // Eyes
        const eyeBox = regionBox("Eyes");
        const perrlaBtn = document.createElement("button");
        perrlaBtn.className = "choice-btn"; perrlaBtn.textContent = "PERRLA (both normal)";
        perrlaBtn.style.marginBottom = "10px";
        perrlaBtn.onclick = () => { s.eyes = { leftSize: "Normal", leftReactivity: "Reactive", rightSize: "Normal", rightReactivity: "Reactive" }; ctx.rerender(); };
        eyeBox.appendChild(perrlaBtn);
        buttonsRow(eyeBox, { label: "Left — size", options: ["Normal", "Dilated", "Constricted", "Pinpoint"], value: s.eyes.leftSize, onChange: v => { s.eyes.leftSize = v; ctx.rerender(); } });
        buttonsRow(eyeBox, { label: "Left — reactivity", options: ["Reactive", "Sluggish", "Non-reactive", "Fixed"], value: s.eyes.leftReactivity, onChange: v => { s.eyes.leftReactivity = v; ctx.rerender(); } });
        buttonsRow(eyeBox, { label: "Right — size", options: ["Normal", "Dilated", "Constricted", "Pinpoint"], value: s.eyes.rightSize, onChange: v => { s.eyes.rightSize = v; ctx.rerender(); } });
        buttonsRow(eyeBox, { label: "Right — reactivity", options: ["Reactive", "Sluggish", "Non-reactive", "Fixed"], value: s.eyes.rightReactivity, onChange: v => { s.eyes.rightReactivity = v; ctx.rerender(); } });

        // Remaining regions — simple normal-finding toggles (placeholders for a later detail pass)
        const simpleRegions = [
          ["neckNormal", "Neck", "Neck supple; no JVD; trachea midline."],
          ["chestNormal", "Chest/Lungs", "Pt denies chest pain or shortness of breath. Lung sounds are clear bilaterally with equal rise and fall of the chest noted."],
          ["cardiacNormal", "Cardiac", "Regular rate and rhythm; no gallops, rubs, or murmurs appreciated."],
          ["abdomenNormal", "Abdomen", "Abdomen is soft, nontender, and non-distended with no reported pain or discomfort."],
          ["backNormal", "Back", "No step-offs, tenderness, or deformity noted to the back."],
          ["extremitiesNormal", "Extremities", "Pt demonstrates spontaneous movement of all extremities with no motor or sensory deficits noted."],
          ["perfusionNormal", "Perfusion", "CSM intact x4 with capillary refill less than 3 seconds."],
          ["neuroNormal", "Neuro/Mental Status", "Neuro grossly intact; no focal deficits noted."],
          ["generalNoTrauma", "General", "No recent trauma was reported by pt, and no obvious signs of trauma were noted during assessment."]
        ];
        simpleRegions.forEach(([key, label, sentence]) => {
          toggleChip(container, { label: `${label}: normal`, checked: !!s[key], onChange: v => { s[key] = v; ctx.rerender(); } });
        });
      },
      assemble() {
        const s = getState("Assessment");
        const frags = [];

        if (s.skin && (s.skin.color || s.skin.moisture || s.skin.temp)) {
          const parts = [s.skin.color, s.skin.moisture, s.skin.temp].filter(Boolean);
          frags.push(`Skin is ${joinList(parts)}.`);
        }
        if (s.headFace) {
          if (s.headFace.normal) frags.push("No signs of trauma, swelling, or bruising noted to the head or face. Face symmetric, no droop noted.");
          else if (s.headFace.findings && s.headFace.findings.length) frags.push(`${joinList(s.headFace.findings)} noted to the head/face.`);
        }
        if (s.speechNeuro) {
          if (s.speechNeuro.normal) frags.push("No slurred speech, difficulty speaking, word-finding difficulty, or swallowing difficulty noted.");
          else if (s.speechNeuro.findings && s.speechNeuro.findings.length) frags.push(`${joinList(s.speechNeuro.findings)} noted.`);
        }
        if (s.eyes) {
          const e = s.eyes;
          if (e.leftSize === "Normal" && e.leftReactivity === "Reactive" && e.rightSize === "Normal" && e.rightReactivity === "Reactive") {
            frags.push("PERRLA.");
          } else if (e.leftSize && e.rightSize && e.leftSize === e.rightSize && e.leftReactivity === e.rightReactivity) {
            frags.push(`Pupils bilaterally ${e.leftSize.toLowerCase()} and ${(e.leftReactivity || "").toLowerCase()}.`);
          } else {
            const clauses = [];
            if (e.leftSize || e.leftReactivity) clauses.push(`left pupil ${(e.leftSize || "").toLowerCase()}${e.leftReactivity ? " and " + e.leftReactivity.toLowerCase() : ""}`.trim());
            if (e.rightSize || e.rightReactivity) clauses.push(`right pupil ${(e.rightSize || "").toLowerCase()}${e.rightReactivity ? " and " + e.rightReactivity.toLowerCase() : ""}`.trim());
            if (clauses.length) frags.push(clauses.join("; ") + ".");
          }
        }
        if (s.neckNormal) frags.push("Neck supple; no JVD; trachea midline.");
        if (s.chestNormal) frags.push("Pt denies chest pain or shortness of breath. Lung sounds are clear bilaterally with equal rise and fall of the chest noted.");
        if (s.cardiacNormal) frags.push("Regular rate and rhythm; no gallops, rubs, or murmurs appreciated.");
        if (s.abdomenNormal) frags.push("Abdomen is soft, nontender, and non-distended with no reported pain or discomfort.");
        if (s.backNormal) frags.push("No step-offs, tenderness, or deformity noted to the back.");
        if (s.extremitiesNormal) frags.push("Pt demonstrates spontaneous movement of all extremities with no motor or sensory deficits noted.");
        if (s.perfusionNormal) frags.push("CSM intact x4 with capillary refill less than 3 seconds.");
        if (s.neuroNormal) frags.push("Neuro grossly intact; no focal deficits noted.");
        if (s.generalNoTrauma) frags.push("No recent trauma was reported by pt, and no obvious signs of trauma were noted during assessment.");

        return frags.join(" ");
      }
    },

    Vitals: {
      renderTab(container, ctx) {
        const s = getState("Vitals");
        const inline = document.createElement("div");
        inline.className = "field-row";
        const lbl = document.createElement("span"); lbl.className = "field-label"; lbl.textContent = "Initial vital signs"; inline.appendChild(lbl);
        const wrap = document.createElement("div"); wrap.className = "inline-fields";
        [["bp", "BP"], ["hr", "HR"], ["rr", "RR"], ["spo2", "SpO2"], ["bgl", "BGL"]].forEach(([k, ph]) => {
          const i = document.createElement("input");
          i.type = "text"; i.placeholder = ph; i.value = s[k] || "";
          i.oninput = () => { s[k] = i.value; ctx.refreshPreview(); };
          wrap.appendChild(i);
        });
        inline.appendChild(wrap);
        container.appendChild(inline);

        buttonsRow(container, { label: "IV gauge", options: ["14", "16", "18", "20", "22", "24"], value: s.ivGauge, onChange: v => { s.ivGauge = v; ctx.rerender(); } });
        quickFillTextRow(container, { label: "IV site", quickOptions: ["L AC", "R AC", "L hand", "R hand"], dropdownOptions: ["L FA", "R FA", "EJ", "IO"], value: s.ivSite, onChange: v => { s.ivSite = v; ctx.rerender(); }, onTextInput: v => { s.ivSite = v; ctx.refreshPreview(); } });
        toggleChip(container, { label: "No IV — poor vascular access", checked: !!s.noIv, onChange: v => { s.noIv = v; ctx.rerender(); } });

        buttonsRow(container, { label: "ECG", options: [{ label: "4-lead", value: "4-lead" }, { label: "12-lead", value: "12-lead" }], value: s.ecgType, onChange: v => { s.ecgType = v; ctx.rerender(); } });
        quickFillTextRow(container, { label: "Rhythm", quickOptions: ["sinus rhythm", "sinus tachycardia", "sinus bradycardia"], dropdownOptions: ["atrial fibrillation", "atrial flutter", "supraventricular tachycardia"], value: s.ecgRhythm, onChange: v => { s.ecgRhythm = v; ctx.rerender(); }, onTextInput: v => { s.ecgRhythm = v; ctx.refreshPreview(); } });
        textRow(container, { label: "Rate", value: s.ecgRate, placeholder: "e.g. 90", onInput: v => { s.ecgRate = v; ctx.refreshPreview(); } });
        toggleChip(container, { label: "Add STEMI finding", checked: !!s.stemiOn, onChange: v => { s.stemiOn = v; ctx.rerender(); } });
        if (s.stemiOn) {
          textRow(container, { label: "Leads", value: s.stemiLeads, placeholder: "e.g. II, III, aVF", onInput: v => { s.stemiLeads = v; ctx.refreshPreview(); } });
          quickFillTextRow(container, { label: "Location", quickOptions: ["inferior", "anterior", "lateral", "septal"], value: s.stemiLocation, onChange: v => { s.stemiLocation = v; ctx.rerender(); }, onTextInput: v => { s.stemiLocation = v; ctx.refreshPreview(); } });
        }

        buttonsRow(container, { label: "O2 device", options: ["n/c", "NRB", "BVM", "blow-by"], value: s.o2Device, onChange: v => { s.o2Device = v; ctx.rerender(); } });
        textRow(container, { label: "O2 flow rate", value: s.o2Rate, placeholder: "e.g. 5", onInput: v => { s.o2Rate = v; ctx.refreshPreview(); } });
      },
      assemble() {
        const s = getState("Vitals");
        const frags = [];
        const parts = [];
        if (s.bp) parts.push(`blood pressure ${s.bp}`);
        if (s.hr) parts.push(`heart rate ${s.hr}`);
        if (s.rr) parts.push(`respiratory rate ${s.rr}`);
        if (s.spo2) parts.push(`SpO2 ${s.spo2}%`);
        if (s.bgl) parts.push(`blood glucose ${s.bgl}`);
        if (parts.length) frags.push(`Initial vital signs were ${parts.join(", ")}.`);
        if (s.ivGauge && s.ivSite) frags.push(`A ${s.ivGauge} ga IV was established in the ${s.ivSite}.`);
        if (s.noIv) frags.push("IV access was not attempted due to poor vascular access and pt's stable condition.");
        if (s.ecgType && s.ecgRhythm && s.ecgRate) {
          frags.push(s.ecgType === "12-lead"
            ? `12-lead ECG shows ${s.ecgRhythm} @ ${s.ecgRate} BPM with no ectopy or acute ST elevation.`
            : `4-lead ECG shows ${s.ecgRhythm} @ ${s.ecgRate} BPM with no ectopy.`);
        }
        if (s.stemiOn && s.stemiLeads && s.stemiLocation) frags.push(`12-lead ECG demonstrates ST-segment elevation in leads ${s.stemiLeads}, consistent with a ${s.stemiLocation} STEMI.`);
        if (s.o2Device && s.o2Rate) frags.push(`O2 was administered via ${s.o2Device} @ ${s.o2Rate} LPM.`);
        return frags.join(" ");
      }
    },

    Treatment: {
      renderTab(container, ctx) {
        const s = getState("Treatment");
        if (!s.treatments) s.treatments = [];
        if (!s.draft) s.draft = { name: null, result: null };

        toggleChip(container, { label: "Duoneb administered — improved", checked: !!s.duoneb, onChange: v => { s.duoneb = v; ctx.rerender(); } });

        const group = document.createElement("div");
        group.className = "repeat-group";
        const title = document.createElement("div"); title.className = "repeat-group-title"; title.textContent = "Medication / treatment given"; group.appendChild(title);
        buttonsRow(group, { label: "Treatment", options: ["Aspirin 324mg PO", "Nitroglycerin SL", "Albuterol via nebulizer", "Zofran IV/IM", "Narcan IN/IM", "Fentanyl IV", "Epinephrine IM"], value: s.draft.name, onChange: v => { s.draft.name = v; ctx.rerender(); } });
        buttonsRow(group, { label: "Result", options: ["without complication", "with improvement noted", "with no change noted"], value: s.draft.result, onChange: v => { s.draft.result = v; ctx.rerender(); } });
        const addBtn = document.createElement("button");
        addBtn.className = "btn btn-ghost btn-sm"; addBtn.textContent = "Add treatment";
        addBtn.onclick = () => {
          if (!s.draft.name || !s.draft.result) {
            showToast(!s.draft.name ? "Pick a treatment first." : "Pick a result first.");
            return;
          }
          s.treatments.push({ id: uid(), name: s.draft.name, result: s.draft.result });
          s.draft = { name: null, result: null };
          ctx.rerender();
        };
        group.appendChild(addBtn);
        s.treatments.forEach(t => {
          const row = document.createElement("div"); row.className = "repeat-instance";
          row.innerHTML = `<span class="txt">${escapeHtml(t.name)} was administered, ${escapeHtml(t.result)}.</span>`;
          const del = document.createElement("button"); del.className = "del-btn"; del.textContent = "✕";
          del.onclick = () => { s.treatments = s.treatments.filter(x => x.id !== t.id); ctx.rerender(); };
          row.appendChild(del);
          group.appendChild(row);
        });
        container.appendChild(group);
      },
      assemble() {
        const s = getState("Treatment");
        const frags = [];
        if (s.duoneb) frags.push("Duoneb was administered with improvement in oxygen saturation and decreased work of breathing.");
        (s.treatments || []).forEach(t => frags.push(`${t.name} was administered, ${t.result}.`));
        return frags.join(" ");
      }
    },

    Extrication: {
      renderTab(container, ctx) {
        const s = getState("Extrication");
        toggleChip(container, { label: "Extricated via stair chair", checked: !!s.stairChair, onChange: v => { s.stairChair = v; ctx.rerender(); } });
      },
      assemble() {
        const s = getState("Extrication");
        return s.stairChair ? "Pt was extricated via stair chair to the stretcher, secured with all straps, and loaded into the ambulance." : "";
      }
    },

    Reassessment: {
      renderTab(container, ctx) {
        const s = getState("Reassessment");
        buttonsRow(container, { label: "Transport condition note", options: [{ label: "Unchanged", value: "unchanged" }, { label: "Improved", value: "improved" }, { label: "Complaint-free", value: "complaintFree" }], value: s.note, onChange: v => { s.note = v; ctx.rerender(); } });
        buttonsRow(container, { label: "Priority", options: [{ label: "Priority 1, emergent", value: "priority 1, emergent" }, { label: "Priority 2, non-emergent", value: "priority 2, non-emergent" }], value: s.priority, onChange: v => { s.priority = v; ctx.rerender(); } });
        textRow(container, { label: "Destination", value: s.facility !== undefined ? s.facility : runData.facility, placeholder: "e.g. Salem ER", onInput: v => { s.facility = v; ctx.refreshPreview(); } });
        buttonsRow(container, { label: "Securement", options: ["secured to the stretcher via shoulder and waist straps", "seated upright and secured with the shoulder harness"], value: s.securement, onChange: v => { s.securement = v; ctx.rerender(); } });

        const inline = document.createElement("div");
        inline.className = "field-row";
        const lbl = document.createElement("span"); lbl.className = "field-label"; lbl.textContent = "Repeat vitals"; inline.appendChild(lbl);
        const wrap = document.createElement("div"); wrap.className = "inline-fields";
        [["bp", "BP"], ["hr", "HR"], ["rr", "RR"], ["spo2", "SpO2"]].forEach(([k, ph]) => {
          const i = document.createElement("input");
          i.type = "text"; i.placeholder = ph; i.value = s["repeat_" + k] || "";
          i.oninput = () => { s["repeat_" + k] = i.value; ctx.refreshPreview(); };
          wrap.appendChild(i);
        });
        inline.appendChild(wrap);
        container.appendChild(inline);
      },
      assemble() {
        const s = getState("Reassessment");
        const frags = [];
        if (s.note === "unchanged") frags.push("Pt was monitored throughout transport with no significant change in condition noted.");
        if (s.note === "improved") frags.push("Pt was monitored throughout transport with continued improvement in overall condition.");
        if (s.note === "complaintFree") frags.push("Pt remained complaint-free and rested comfortably during transport.");
        const facility = s.facility !== undefined ? s.facility : runData.facility;
        if (s.priority && facility && s.securement) frags.push(`Pt transported ${s.priority} to ${facility}, ${s.securement}.`);
        const rp = [];
        if (s.repeat_bp) rp.push(`blood pressure ${s.repeat_bp}`);
        if (s.repeat_hr) rp.push(`heart rate ${s.repeat_hr}`);
        if (s.repeat_rr) rp.push(`respiratory rate ${s.repeat_rr}`);
        if (s.repeat_spo2) rp.push(`SpO2 ${s.repeat_spo2}%`);
        if (rp.length) frags.push(`Repeat vital signs were ${rp.join(", ")}.`);
        return frags.join(" ");
      },
      onInsert() {
        const s = getState("Reassessment");
        if (s.facility) { runData.facility = s.facility; saveRunData(); }
      }
    },

    Notification: {
      renderTab(container, ctx) {
        const s = getState("Notification");
        textRow(container, { label: "Facility", value: s.facility !== undefined ? s.facility : runData.facility, placeholder: "e.g. Salem ER", onInput: v => { s.facility = v; ctx.refreshPreview(); } });
        toggleChip(container, { label: "Notified via cell phone on recorded line", checked: !!s.plain, onChange: v => { s.plain = v; ctx.rerender(); } });
        toggleChip(container, { label: "This is an activation (STEMI/stroke/trauma/sepsis)", checked: !!s.activationOn, onChange: v => { s.activationOn = v; ctx.rerender(); } });
        if (s.activationOn) {
          quickFillTextRow(container, { label: "Activation type", quickOptions: ["STEMI", "stroke", "trauma", "sepsis"], value: s.activationType, onChange: v => { s.activationType = v; ctx.rerender(); }, onTextInput: v => { s.activationType = v; ctx.refreshPreview(); } });
        }
      },
      assemble() {
        const s = getState("Notification");
        const facility = s.facility !== undefined ? s.facility : runData.facility;
        const frags = [];
        if (s.plain && facility) frags.push(`${facility} was notified via cell phone on a recorded line.`);
        if (s.activationOn && facility && s.activationType) frags.push(`${facility} was notified of a ${s.activationType} activation via cell phone on a recorded line.`);
        return frags.join(" ");
      },
      onInsert() {
        const s = getState("Notification");
        if (s.facility) { runData.facility = s.facility; saveRunData(); }
      }
    },

    Disposition: {
      renderTab(container, ctx) {
        const s = getState("Disposition");
        toggleChip(container, { label: "Transported without incident", checked: !!s.noIncident, onChange: v => { s.noIncident = v; ctx.rerender(); } });
        toggleChip(container, { label: "Stand-pivot to hospital bed", checked: !!s.standPivot, onChange: v => { s.standPivot = v; ctx.rerender(); } });
        buttonsRow(container, { label: "Care received by", options: ["the receiving RN", "the receiving RN and MD", "triage staff", "the charge nurse"], value: s.receiver, onChange: v => { s.receiver = v; ctx.rerender(); } });
        textRow(container, { label: "Facility", value: s.facility !== undefined ? s.facility : runData.facility, placeholder: "e.g. Salem ER", onInput: v => { s.facility = v; ctx.refreshPreview(); } });
      },
      assemble() {
        const s = getState("Disposition");
        const facility = s.facility !== undefined ? s.facility : runData.facility;
        const frags = [];
        if (s.noIncident) frags.push("Pt was transported to the receiving facility without incident.");
        if (s.standPivot) frags.push("Pt transferred from the stretcher to the hospital bed via stand and pivot without difficulty.");
        if (s.receiver && facility) frags.push(`Care and report were transferred to ${s.receiver} at ${facility}.`);
        return frags.join(" ");
      },
      onInsert() {
        const s = getState("Disposition");
        if (s.facility) { runData.facility = s.facility; saveRunData(); }
      }
    }
  };

  // ---------- engine: render active tab, preview, insert ----------
  const ctx = {
    rerender: () => { saveSectionState(); renderActiveTab(); },
    refreshPreview: () => { saveSectionState(); refreshPreviewOnly(); }
  };

  function renderSectionTabs() {
    const bar = $("sectionTabs");
    bar.innerHTML = "";
    SECTIONS.forEach((sec, idx) => {
      const t = document.createElement("button");
      t.className = "section-tab" + (sec.key === activeSection ? " active" : "");
      const hasContent = narrativeBlocks[sec.key] && narrativeBlocks[sec.key].trim();
      t.innerHTML = `<span class="num">${idx + 1}</span>${escapeHtml(sec.title)}${hasContent ? '<span class="dot"></span>' : ""}`;
      t.onclick = () => { activeSection = sec.key; renderSectionTabs(); renderActiveTab(); };
      bar.appendChild(t);
    });
  }

  function renderRunDataStrip() {
    const el = $("runDataStrip");
    const parts = [];
    parts.push(`<b>Units:</b> <span class="chip">${runData.units.length ? escapeHtml(runData.units.join(", ")) : "none yet"}</span>`);
    parts.push(`<b>Mutual aid:</b> <span class="chip">${escapeHtml(runData.mutualAid || "—")}</span>`);
    parts.push(`<b>Facility:</b> <span class="chip">${escapeHtml(runData.facility || "not set yet")}</span>`);
    parts.push(`<b>Reason:</b> <span class="chip">${escapeHtml(runData.dispatchReason || "not set yet")}</span>`);
    el.innerHTML = parts.join(" &nbsp; ");
  }

  function renderActiveTab() {
    const wrap = $("builderWrap");
    wrap.innerHTML = "";
    const def = SECTION_DEFS[activeSection];
    def.renderTab(wrap, ctx);

    const preview = document.createElement("div");
    preview.className = "preview-box";
    wrap.appendChild(preview);
    currentPreviewEl = preview;
    refreshPreviewOnly();

    const actions = document.createElement("div");
    actions.className = "section-actions";
    const insertBtn = document.createElement("button");
    insertBtn.className = "btn btn-primary btn-sm";
    insertBtn.textContent = narrativeBlocks[activeSection] ? "Update this section" : "Insert this section";
    insertBtn.onclick = () => {
      const ok = insertSection(activeSection);
      if (!ok) showToast("Nothing built yet — make a selection above first.");
    };
    actions.appendChild(insertBtn);
    wrap.appendChild(actions);

    // manual "type your own" — appends to (not replaces) the section block
    const manual = document.createElement("div");
    manual.className = "manual-entry";
    manual.innerHTML = `
      <span class="field-label">Or type your own sentence and add it to this section</span>
      <textarea id="manualBox" style="min-height:56px;" placeholder="Type a custom sentence..."></textarea>
      <div class="section-actions"><button class="btn btn-ghost btn-sm" id="manualAddBtn">Add to section</button></div>
    `;
    wrap.appendChild(manual);
    $("manualAddBtn").onclick = () => {
      const val = $("manualBox").value.trim();
      if (!val) return;
      appendToBlock(activeSection, val);
      $("manualBox").value = "";
    };
  }

  function refreshPreviewOnly() {
    if (!currentPreviewEl) return;
    const text = SECTION_DEFS[activeSection].assemble(ctx);
    currentPreviewEl.textContent = text || "Nothing selected yet — build the sentence above.";
    currentPreviewEl.classList.toggle("filled", !!text);
  }

  function insertSection(key) {
    const def = SECTION_DEFS[key];
    const generated = def.assemble(ctx);
    if (!generated) return false;
    const existing = narrativeBlocks[key] || "";
    const wasHandEdited = existing && existing !== (lastGenerated[key] || "");
    if (existing && wasHandEdited) {
      if (!confirm("This section has text that doesn't match what was last generated (looks hand-edited). Replace it with the newly built version?")) return true; // user chose to cancel, not an error state
    }
    narrativeBlocks[key] = generated;
    lastGenerated[key] = generated;
    saveBlocks(); saveLastGenerated();
    if (def.onInsert) def.onInsert();
    renderSectionTabs();
    renderNarrativePanel();
    renderActiveTab();
    return true;
  }

  function appendToBlock(key, text) {
    const existing = (narrativeBlocks[key] || "").trim();
    narrativeBlocks[key] = existing ? existing + " " + ensurePeriod(text) : ensurePeriod(text);
    saveBlocks();
    renderSectionTabs();
    renderNarrativePanel();
  }

  // ---------- narrative panel ----------
  function renderNarrativePanel() {
    const panel = $("narrativePanel");
    panel.innerHTML = "";
    SECTIONS.forEach((sec, idx) => {
      const block = document.createElement("div");
      block.className = "narr-block";
      const head = document.createElement("div");
      head.className = "narr-block-head";
      head.innerHTML = `<span><span class="num">${idx + 1}</span>${escapeHtml(sec.title)}</span>`;
      block.appendChild(head);
      const ta = document.createElement("textarea");
      ta.value = narrativeBlocks[sec.key] || "";
      ta.placeholder = "(empty — build it on the left, or type directly here)";
      ta.style.minHeight = "50px";
      ta.oninput = () => {
        narrativeBlocks[sec.key] = ta.value;
        saveBlocks();
        renderSectionTabs();
        autoGrow(ta);
      };
      block.appendChild(ta);
      panel.appendChild(block);
      autoGrow(ta);
    });
  }
  function autoGrow(ta) {
    ta.style.height = "auto";
    ta.style.height = Math.max(44, ta.scrollHeight) + "px";
  }

  function joinNarrative() {
    return SECTIONS.map(sec => (narrativeBlocks[sec.key] || "").trim()).filter(Boolean).join("\n\n");
  }

  // ---------- AI drafting ----------
  async function draftNarrative() {
    const notes = $("notesBox").value.trim();
    const statusEl = $("draftStatus");
    if (!notes) { statusEl.textContent = "Add shorthand notes first."; statusEl.className = "status-line err"; return; }
    const btn = $("draftBtn");
    btn.disabled = true;
    statusEl.textContent = "Drafting…"; statusEl.className = "status-line";
    try {
      const resp = await fetch("/.netlify/functions/draft", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes, styleExamples, teachMeRules })
      });
      if (!resp.ok) { const e = await resp.json().catch(() => ({})); throw new Error(e.error || `Request failed (${resp.status})`); }
      const data = await resp.json();
      narrativeBlocks["_aiDraft"] = (data.narrative || "").trim();
      saveBlocks();
      renderAiDraftBox();
      statusEl.textContent = "Draft ready below — move pieces into sections as needed.";
      statusEl.className = "status-line ok";
    } catch (err) {
      console.error(err);
      statusEl.textContent = "Draft failed: " + err.message;
      statusEl.className = "status-line err";
    } finally { btn.disabled = false; }
  }

  function renderAiDraftBox() {
    const box = $("aiDraftBox");
    box.value = narrativeBlocks["_aiDraft"] || "";
  }

  // ---------- AI review ----------
  async function reviewNarrative() {
    const narrative = joinNarrative();
    const statusEl = $("reviewStatus");
    const resultsEl = $("reviewResults");
    if (!narrative) { statusEl.textContent = "Nothing to review yet."; statusEl.className = "status-line err"; return; }
    const btn = $("reviewBtn");
    btn.disabled = true;
    statusEl.textContent = "Reviewing…"; statusEl.className = "status-line";
    resultsEl.innerHTML = "";
    try {
      const resp = await fetch("/.netlify/functions/review", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ narrative, styleExamples, teachMeRules })
      });
      if (!resp.ok) { const e = await resp.json().catch(() => ({})); throw new Error(e.error || `Request failed (${resp.status})`); }
      const data = await resp.json();
      renderReview(data);
      statusEl.textContent = "Review complete."; statusEl.className = "status-line ok";
    } catch (err) {
      console.error(err);
      statusEl.textContent = "Review failed: " + err.message; statusEl.className = "status-line err";
    } finally { btn.disabled = false; }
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
      const sectionOptions = SECTIONS.map(s => `<option value="${s.key}">${escapeHtml(s.title)}</option>`).join("");
      card.innerHTML = `
        <span class="cat">${escapeHtml(gap.category || "Note")}</span>
        <div class="q">${escapeHtml(gap.question || "")}</div>
        <div class="card-row">
          <input type="text" id="gapAnswer-${idx}" placeholder="Your answer (or 'not obtained' / 'deferred')">
          <select id="gapSection-${idx}">${sectionOptions}</select>
          <button class="btn btn-primary btn-sm" id="gapAdd-${idx}">Add</button>
          <button class="btn btn-ghost btn-sm" id="gapDismiss-${idx}">Dismiss</button>
        </div>
      `;
      resultsEl.appendChild(card);
      $(`gapAdd-${idx}`).onclick = () => {
        const ans = $(`gapAnswer-${idx}`).value.trim();
        const targetSection = $(`gapSection-${idx}`).value;
        if (!ans) return;
        const sentence = tpl.replace("{answer}", ans);
        appendToBlock(targetSection, sentence);
        card.remove();
      };
      $(`gapDismiss-${idx}`).onclick = () => card.remove();
    });
  }

  // ---------- rewrite (reorganize) ----------
  async function rewriteNarrative() {
    const narrative = joinNarrative();
    const statusEl = $("rewriteStatus");
    if (!narrative) { alert("Nothing to reorganize yet."); return; }
    statusEl.textContent = "Reorganizing…"; statusEl.className = "status-line";
    try {
      const resp = await fetch("/.netlify/functions/reorganize", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ narrative, sections: SECTIONS.map(s => ({ key: s.key, title: s.title })) })
      });
      if (!resp.ok) { const e = await resp.json().catch(() => ({})); throw new Error(e.error || `Request failed (${resp.status})`); }
      const data = await resp.json();
      showRewritePreview(data);
      statusEl.textContent = ""; statusEl.className = "status-line";
    } catch (err) {
      console.error(err);
      statusEl.textContent = "Reorganize failed: " + err.message; statusEl.className = "status-line err";
    }
  }

  function showRewritePreview(data) {
    const body = $("rewriteModalBody");
    body.innerHTML = "";
    const proposed = data.sections || {};
    SECTIONS.forEach(sec => {
      const oldText = narrativeBlocks[sec.key] || "";
      const newText = proposed[sec.key] || "";
      if (!oldText && !newText) return;
      if (oldText.trim() === newText.trim()) return;
      const div = document.createElement("div");
      div.className = "diff-section";
      div.innerHTML = `
        <div class="diff-head"><span>${escapeHtml(sec.title)}</span><button class="btn btn-ghost btn-sm apply-one">Apply</button></div>
        <div class="diff-body">
          <div class="diff-col old"><span class="diff-label">Current</span>${escapeHtml(oldText) || "<i>(empty)</i>"}</div>
          <div class="diff-col new"><span class="diff-label">Proposed</span>${escapeHtml(newText) || "<i>(empty)</i>"}</div>
        </div>
      `;
      div.querySelector(".apply-one").onclick = () => {
        narrativeBlocks[sec.key] = newText;
        saveBlocks(); renderSectionTabs(); renderNarrativePanel();
        div.remove();
      };
      body.appendChild(div);
    });
    if (Array.isArray(data.flags) && data.flags.length) {
      const flagsBox = document.createElement("div");
      flagsBox.className = "flags-box";
      flagsBox.innerHTML = `<b style="color:var(--red);font-size:12px;">Needs your judgment — not auto-placed:</b>`;
      data.flags.forEach(f => {
        const p = document.createElement("div");
        p.className = "flag-item";
        p.textContent = f;
        flagsBox.appendChild(p);
      });
      body.appendChild(flagsBox);
    }
    $("applyAllBtn").onclick = () => {
      SECTIONS.forEach(sec => { if (proposed[sec.key] !== undefined) narrativeBlocks[sec.key] = proposed[sec.key]; });
      saveBlocks(); renderSectionTabs(); renderNarrativePanel();
      closeRewriteModal();
    };
    $("rewriteModalOverlay").style.display = "flex";
  }
  function closeRewriteModal() { $("rewriteModalOverlay").style.display = "none"; }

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
        if (joinNarrative().trim() && !confirm("Replace the current report with this saved one?")) return;
        SECTIONS.forEach(sec => { narrativeBlocks[sec.key] = ""; });
        narrativeBlocks[SECTIONS[0].key] = entry.narrative; // fallback: dump whole thing in first block if we don't have per-section data
        if (entry.blocks) narrativeBlocks = Object.assign({}, entry.blocks);
        saveBlocks(); renderSectionTabs(); renderNarrativePanel();
        closeArchive();
      };
      const del = document.createElement("button");
      del.className = "del-btn"; del.textContent = "✕";
      del.onclick = () => { archive = archive.filter(e => e.id !== entry.id); saveArchive(); renderArchiveList(); };
      actions.appendChild(loadBtn); actions.appendChild(del);
      item.appendChild(actions);
      list.appendChild(item);
    });
  }

  function saveCurrentToArchive(clearAfter) {
    const narrative = joinNarrative();
    if (!narrative) { alert("Nothing to save yet."); return; }
    const label = prompt('Label for this report (e.g. "Seizure – 2M"):', "");
    if (label === null) return;
    archive.push({ id: uid(), label: label.trim() || "Untitled report", date: new Date().toLocaleDateString(), narrative, blocks: Object.assign({}, narrativeBlocks) });
    saveArchive();
    renderArchiveList();
    if (clearAfter) {
      SECTIONS.forEach(sec => { narrativeBlocks[sec.key] = ""; });
      narrativeBlocks["_aiDraft"] = "";
      sectionState = {};
      lastGenerated = {};
      saveBlocks(); saveSectionState(); saveLastGenerated();
      $("notesBox").value = ""; saveNotes();
      renderSectionTabs(); renderNarrativePanel(); renderActiveTab(); renderAiDraftBox();
      $("reviewResults").innerHTML = "";
    }
  }

  function openArchive() { renderArchiveList(); $("archiveOverlay").style.display = "flex"; }
  function closeArchive() { $("archiveOverlay").style.display = "none"; }

  // ---------- settings ----------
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

  function openModal() { $("modalOverlay").style.display = "flex"; }
  function closeModal() { $("modalOverlay").style.display = "none"; }
  function showPane(which) {
    ["style", "teach"].forEach(p => {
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
    renderRunDataStrip();
    renderSectionTabs();
    renderActiveTab();
    renderNarrativePanel();
    renderAiDraftBox();
    renderExampleList();
    renderTeachMeList();
    updateClock();
    setInterval(updateClock, 30000);

    $("draftBtn").onclick = draftNarrative;
    $("reviewBtn").onclick = reviewNarrative;
    $("rewriteBtn").onclick = rewriteNarrative;
    $("closeRewriteModal").onclick = closeRewriteModal;
    $("rewriteModalOverlay").onclick = (e) => { if (e.target.id === "rewriteModalOverlay") closeRewriteModal(); };

    $("copyBtn").onclick = () => {
      const text = joinNarrative();
      navigator.clipboard.writeText(text).then(() => {
        $("draftStatus").textContent = "Copied full narrative to clipboard.";
        $("draftStatus").className = "status-line ok";
      }).catch(() => {});
    };
    $("saveArchiveBtn").onclick = () => saveCurrentToArchive(false);
    $("saveNewArchiveBtn").onclick = () => saveCurrentToArchive(true);
    $("clearBtn").onclick = () => {
      if (confirm("Clear the entire current report (all sections, notes, and run data)?")) {
        SECTIONS.forEach(sec => { narrativeBlocks[sec.key] = ""; });
        narrativeBlocks["_aiDraft"] = "";
        sectionState = {}; lastGenerated = {};
        runData = { units: [], mutualAid: "Atlantic BLS", facility: "", dispatchReason: "" };
        saveBlocks(); saveSectionState(); saveLastGenerated(); saveRunData();
        $("notesBox").value = ""; saveNotes();
        renderSectionTabs(); renderNarrativePanel(); renderActiveTab(); renderAiDraftBox();
        $("reviewResults").innerHTML = "";
      }
    };
    $("notesBox").oninput = saveNotes;

    $("archiveBtn").onclick = openArchive;
    $("closeArchive").onclick = closeArchive;
    $("archiveOverlay").onclick = (e) => { if (e.target.id === "archiveOverlay") closeArchive(); };

    $("settingsBtn").onclick = openModal;
    $("closeModal").onclick = closeModal;
    $("modalOverlay").onclick = (e) => { if (e.target.id === "modalOverlay") closeModal(); };
    $("tab-style").onclick = () => showPane("style");
    $("tab-teach").onclick = () => showPane("teach");

    $("addExampleBtn").onclick = () => {
      const val = $("newExampleBox").value.trim();
      if (!val) return;
      styleExamples.push(val); saveExamples();
      $("newExampleBox").value = "";
      renderExampleList();
    };
    $("addTeachMeBtn").onclick = () => {
      const val = $("newTeachMeBox").value.trim();
      if (!val) return;
      teachMeRules.push(val); saveTeachMe();
      $("newTeachMeBox").value = "";
      renderTeachMeList();
    };
  }

  document.addEventListener("DOMContentLoaded", init);
})();
