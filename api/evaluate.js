function getTextFromResponse(data) {
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }

  const outputItems = Array.isArray(data.output) ? data.output : [];
  for (const item of outputItems) {
    const contentItems = Array.isArray(item.content) ? item.content : [];
    for (const content of contentItems) {
      if (typeof content.text === "string" && content.text.trim()) {
        return content.text.trim();
      }
    }
  }

  return "";
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const apiKey = process.env.DOUBAO_API_KEY;
  const model = process.env.DOUBAO_MODEL || "doubao-seed-2-0-pro-260215";

  if (!apiKey) {
    res.status(500).json({ error: "Missing DOUBAO_API_KEY in Vercel environment variables" });
    return;
  }

  try {
    const { systemPrompt, userPrompt } = req.body || {};
    if (!systemPrompt || !userPrompt) {
      res.status(400).json({ error: "Missing prompts" });
      return;
    }

    const response = await fetch("https://ark.cn-beijing.volces.com/api/v3/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "system",
            content: [{ type: "input_text", text: systemPrompt }]
          },
          {
            role: "user",
            content: [{ type: "input_text", text: userPrompt }]
          }
        ]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      res.status(response.status).json({
        error: "Doubao evaluate request failed",
        details: errorText
      });
      return;
    }

    const data = await response.json();
    const text = getTextFromResponse(data);

    if (!text) {
      res.status(502).json({ error: "Doubao evaluate returned empty text", raw: data });
      return;
    }

    try {
      const result = JSON.parse(text);
      res.status(200).json({ result });
    } catch (parseError) {
      res.status(502).json({
        error: "Doubao evaluate returned non-JSON content",
        details: text,
        parse_error: parseError.message
      });
    }
  } catch (error) {
    res.status(500).json({ error: error.message || "Unexpected error in evaluate API" });
  }
};
