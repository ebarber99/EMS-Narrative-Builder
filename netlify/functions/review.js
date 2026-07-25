// Netlify serverless function: reviews a narrative against the user's teach-me
// rules and a standard EMS completeness checklist, returning structured gaps.
// Nothing is auto-inserted — each gap is a question for the user to answer.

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

  const narrative = (payload.narrative || "").trim();
  const styleExamples = Array.isArray(payload.styleExamples) ? payload.styleExamples : [];
  const teachMeRules = Array.isArray(payload.teachMeRules) ? payload.teachMeRules : [];

  if (!narrative) {
    return { statusCode: 400, body: JSON.stringify({ error: "No narrative provided" }) };
  }

  const rulesBlock = teachMeRules.length
    ? teachMeRules.map(r => `- ${r}`).join("\n")
    : "(No explicit rules saved yet.)";

  const styleBlock = styleExamples.length
    ? styleExamples.map((ex, i) => `Example ${i + 1}:\n${ex}`).join("\n\n---\n\n")
    : "(No style examples saved yet.)";

  const system = `You are reviewing a completed EMS patient care report narrative before submission. You do NOT rewrite the narrative. You only identify gaps and issues, phrased as short questions for the author to answer themselves.

Hard rules the author follows (use these to judge what's missing or inconsistent, not to invent content):
${rulesBlock}

Style reference (for judging tone/phrasing consistency only):
${styleBlock}

Check the narrative against this standard EMS completeness checklist:
- Missing initial or repeat vital signs
- Missing pain scores (if a pain complaint is present)
- Medication dose, route, or response not documented
- Treatment given without documented patient response
- Unclear or contradictory information
- Missing pertinent negatives that would normally be expected
- Missing extrication or transfer method
- Missing reassessment or transport condition
- Missing hospital notification or activation details (if applicable)
- Clarity, grammar, or awkward phrasing issues
- Anything else that could strengthen the documentation

Rules for your output:
- Never invent or assume clinical facts. Only ask questions — never state a fact as if it happened.
- Only flag genuine gaps. Do not flag something the narrative already covers.
- Each gap must include a "template" string containing the literal text "{answer}" exactly once, showing how the author's answer would be phrased into a sentence, e.g. "A repeat temperature of {answer} was obtained." If the author answers "not obtained" or "deferred," the template must still read naturally, e.g. "Temperature was {answer}."
- Respond with ONLY valid JSON, no markdown fences, no commentary, in exactly this shape:
{"complete": true or false, "gaps": [{"category": "short category name", "question": "short question", "template": "sentence with {answer} in it"}]}
- If there is nothing meaningful to flag, respond with {"complete": true, "gaps": []}.`;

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
        messages: [{ role: "user", content: `Narrative to review:\n${narrative}` }]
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

    let cleaned = textBlock.text.trim().replace(/^```json\s*/i, "").replace(/^```\s*/, "").replace(/```\s*$/, "");
    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch (e) {
      return { statusCode: 502, body: JSON.stringify({ error: "Could not parse review response" }) };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        complete: !!parsed.complete,
        gaps: Array.isArray(parsed.gaps) ? parsed.gaps : []
      })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message || "Unknown server error" }) };
  }
};
