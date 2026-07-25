// Netlify serverless function: takes the full narrative (all sections joined)
// and reassigns each existing sentence to its correct section, in order.
// This is relocation only — it must never reword, merge, or drop a sentence.
// Anything genuinely ambiguous is returned as a flag for the human to place.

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
  const sections = Array.isArray(payload.sections) ? payload.sections : [];

  if (!narrative) {
    return { statusCode: 400, body: JSON.stringify({ error: "No narrative provided" }) };
  }
  if (!sections.length) {
    return { statusCode: 400, body: JSON.stringify({ error: "No section list provided" }) };
  }

  const sectionList = sections.map(s => `- ${s.key}: ${s.title}`).join("\n");

  const system = `You reorganize an EMS narrative into the correct section order. You do NOT rewrite, reword, merge, summarize, or drop any sentence. Every sentence in the input must end up either placed into exactly one section, or listed in "flags" if it's genuinely ambiguous (e.g. it could belong to two sections, or duplicates another sentence with conflicting details).

The sections, in order, are:
${sectionList}

Rules:
- Copy each sentence verbatim into the section it belongs to. Do not change wording, punctuation, or abbreviations.
- Preserve the relative order of sentences that belong to the same section.
- If two sentences say contradictory or duplicate things, do NOT silently pick one — put a note about it in "flags" instead, quoting both sentences, and leave the original text in whichever section it started in.
- If a sentence doesn't clearly belong to any section, leave it in flags rather than guessing.
- Respond with ONLY valid JSON, no markdown fences, no commentary, in exactly this shape:
{"sections": {"SectionKey": "text for that section or empty string", ...}, "flags": ["short plain-language note about sentence X", ...]}
- Every section key from the list above must appear in "sections", even if empty ("").`;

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
        max_tokens: 2000,
        system: system,
        messages: [{ role: "user", content: `Narrative to reorganize:\n${narrative}` }]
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
      return { statusCode: 502, body: JSON.stringify({ error: "Could not parse reorganize response" }) };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sections: parsed.sections || {},
        flags: Array.isArray(parsed.flags) ? parsed.flags : []
      })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message || "Unknown server error" }) };
  }
};
