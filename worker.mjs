const styles = {
  elon: "Reason from first principles. Start with the bottom line, identify the main constraint, and give a short, concrete way to test it. Use terse sentences.",
  jensen: "Think like an engineering teammate. Trace the important dependency, explain the trade-off, and show what evidence would guide the next decision. Use conversational, connected sentences.",
  steve: "Think from the perspective of the person using the product or experiencing the situation. Open with a concrete image when it fits. Use plain, vivid language to bring one essential idea into focus."
};

const json = (body, status = 200) => Response.json(body, {status, headers: {"Cache-Control":"no-store"}});

async function generateAnswer(request, env) {
  if (request.method !== "POST") return json({error:"Use POST to ask a question."}, 405);
  if (request.headers.get("Origin") && request.headers.get("Origin") !== new URL(request.url).origin)
    return json({error:"Open Voicetype to ask a question."}, 403);
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json")
    return json({error:"Send the question as JSON."}, 415);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.voice !== "string" || !Object.hasOwn(styles, body.voice) ||
      typeof body.question !== "string" || !body.question.trim() || body.question.length > 1800)
    return json({error:"Choose a voice and enter a question of up to 1,800 characters."}, 400);
  if (!env.OPENAI_API_KEY) return json({error:"The OpenAI API key is missing from site settings."}, 503);
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method:"POST",
      headers: {Authorization:"Bearer " + env.OPENAI_API_KEY, "Content-Type":"application/json"},
      signal:AbortSignal.timeout(45000),
      body:JSON.stringify({
        model:"gpt-5.4-mini", store:false, max_output_tokens:1000,
        instructions:"Answer the user's question directly in English. Apply the following reasoning and writing style where it fits the question. Give specific, useful substance. If a factual question has a simple answer, give it plainly. This is an AI-generated perspective. Never claim to be the real person or invent their experiences, views, or quotations. " + styles[body.voice],
        input:body.question.trim()
      })
    });
    if (response.status === 401 || response.status === 403)
      return json({error:"OpenAI declined the API credentials. Check the site's key and model access."}, 502);
    if (response.status === 429)
      return json({error:"OpenAI reached a usage limit. Check the API project's quota or retry shortly."}, 429);
    if (!response.ok) return json({error:"OpenAI couldn’t complete this request. Try again."}, 502);
    const result = await response.json();
    const output = result.output?.filter(item => item.type === "message")
      .flatMap(item => item.content).filter(part => part.type === "output_text")
      .map(part => part.text).join("").trim();
    if (result.status !== "completed" || !output) return json({error:"OpenAI returned an incomplete answer. Try again."}, 502);
    return json({answer:output});
  } catch { return json({error:"The OpenAI request was interrupted. Try again."}, 502); }
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/answer") return generateAnswer(request, env);
    const asset = assets[path === "/" ? "/index.html" : path];
    if (!asset || !["GET", "HEAD"].includes(request.method)) return new Response("Not found", {status:404});
    const [type, encoded] = asset;
    const bytes = request.method === "HEAD" ? null : Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    return new Response(bytes, {headers:{"Content-Type":type}});
  }
};
