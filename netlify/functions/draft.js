// Netlify serverless function: turns shorthand notes into a full narrative,
// using the user's style examples and teach-me rules. Key stays server-side.

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server is missing ANTHROPIC_API_KEY. Set it in Netlify site settings." }) };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid request body" }) };
  }

  const notes = (payload.notes || "").trim();
  const styleExamples = Array.isArray(payload.styleExamples) ? payload.styleExamples : [];
  const teachMeRules = Array.isArray(payload.teachMeRules) ? payload.teachMeRules : [];

  if (!notes) {
    return { statusCode: 400, body: JSON.stringify({ error: "No notes provided" }) };
  }

  const styleBlock = styleExamples.length
    ? styleExamples.map((ex, i) => `Example ${i + 1}:\n${ex}`).join("\n\n---\n\n")
    : "(No style examples saved yet — write in a clear, professional, standard EMS narrative style.)";

  const rulesBlock = teachMeRules.length
    ? teachMeRules.map(r => `- ${r}`).join("\n")
    : "(No explicit rules saved yet.)";

  const system = `You are an EMS documentation assistant helping a working EMT/paramedic write patient care report narratives.

You will be given:
1. Explicit rules the user has set, which are hard constraints and override any default judgment.
2. Examples of the user's own past narratives, to match their voice, structure, and phrasing habits.
3. Shorthand notes for the current call (which may already include fully-formed sentences built from templates — keep those largely as-is and weave the rest around them).

Hard rules from the user:
${rulesBlock}

Additional rules:
- Write ONLY using facts present in the shorthand notes. Do not invent vitals, times, findings, diagnoses, or circumstances that were not stated.
- If the shorthand is ambiguous or missing standard elements, write around what's given rather than fabricating details.
- Output plain narrative text only — no headers, no markdown, no preamble, no explanation.

STYLE EXAMPLES:
${styleBlock}`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1200,
        system: system,
        messages: [{ role: "user", content: `Shorthand notes for this call:\n${notes}` }]
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return { statusCode: response.status, body: JSON.stringify({ error: `Anthropic API error: ${errText}` }) };
    }

    const data = await response.json();
    const textBlock = (data.content || []).find(c => c.type === "text");
    if (!textBlock) {
      return { statusCode: 502, body: JSON.stringify({ error: "No text returned from model" }) };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ narrative: textBlock.text })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message || "Unknown server error" }) };
  }
};
