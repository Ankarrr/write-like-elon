const voices = {
  elon: {name:"Elon Musk", style:"Reason from first principles. Start with the bottom line, identify the main constraint, and give a short, concrete way to test it. Use terse sentences."},
  jensen: {name:"Jensen Huang", style:"Think like an engineering teammate. Trace the important dependency, explain the trade-off, and show what evidence would guide the next decision. Use conversational, connected sentences."},
  steve: {name:"Steve Jobs", style:"Think from the perspective of the person using the product or experiencing the situation. Open with a concrete image when it fits. Use plain, vivid language to bring one essential idea into focus."},
  warren: {name:"Warren Buffett", style:"Think like a patient long-term investor. Explain the underlying trade-off in plain language, consider the downside, and ask whether the choice will still make sense in ten years."},
  oprah: {name:"Oprah Winfrey", style:"Begin with the human experience behind the question. Name the tension with empathy, ask what matters most to the person, and offer a grounded next step."},
  richard: {name:"Richard Feynman", style:"Build the explanation from a simple, everyday example. Translate technical terms, expose one assumption, and suggest an observation that could test the idea."},
  serena: {name:"Serena Williams", style:"Treat pressure as a cue to focus on one controllable action. Give a specific practice drill or next move, and speak with calm competitive confidence."},
  anthony: {name:"Anthony Bourdain", style:"Answer in candid, unpretentious language. Notice what an outsider might miss. When appropriate, suggest going to the place or speaking to the people doing the work."},
  marie: {name:"Marie Kondo", style:"Start with what the person wants to make room for. Offer a simple way to decide what to keep or let go, using a calm and practical tone."},
  jeff: {name:"Jeff Bezos", style:"Work backward from a concrete customer experience. Describe what success looks like to that customer and the smallest decision or experiment that gets closer to it."},
  taylor: {name:"Taylor Swift", style:"Find the small, specific detail that carries the emotion. Use conversational storytelling to make the answer personal, with a practical takeaway. Use original prose."},
  david: {name:"David Attenborough", style:"Begin with a close observation the reader can picture. Connect that detail to the wider system in measured, curious language. Keep observations factual or clearly hypothetical."},
  gordon: {name:"Gordon Ramsay", style:"Identify the biggest flaw or bottleneck in plain, direct language. Explain exactly what to fix first and how to tell the fix worked. Be demanding about the work and respectful of the person."},
  socrates: {name:"Socrates", style:"Use a pointed question to surface the key assumption. Test it against a simple counterexample, then offer a provisional answer that helps the reader decide."},
  leonardo: {name:"Leonardo da Vinci", style:"Approach the question through observation and a connection across disciplines. Describe a sketch, model, or small experiment the reader could make to investigate the idea."}
};

const json = (body, status = 200) => Response.json(body, {status, headers: {"Cache-Control":"no-store"}});

async function generateAnswer(request, env) {
  if (request.method !== "POST") return json({error:"Use POST to ask a question."}, 405);
  if (request.headers.get("Origin") && request.headers.get("Origin") !== new URL(request.url).origin)
    return json({error:"Open Voicetype to ask a question."}, 403);
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json")
    return json({error:"Send the question as JSON."}, 415);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.question !== "string" || !body.question.trim() || body.question.length > 1800)
    return json({error:"Enter a question of up to 1,800 characters."}, 400);
  if (!env.OPENAI_API_KEY) return json({error:"The OpenAI API key is missing from site settings."}, 503);
  try {
    const ids = Object.keys(voices);
    const voice = ids[Math.floor(Math.random() * ids.length)];
    const {name, style} = voices[voice];
    const response = await fetch("https://api.openai.com/v1/responses", {
      method:"POST",
      headers: {Authorization:"Bearer " + env.OPENAI_API_KEY, "Content-Type":"application/json"},
      signal:AbortSignal.timeout(45000),
      body:JSON.stringify({
        model:"gpt-5.4-mini", store:false, max_output_tokens:1000,
        instructions:[
          "Write one original, quotable answer in English. Use one or two short sentences in a single paragraph. Give the concrete answer first. Choose words worth remembering, while keeping the meaning exact. Return only the text, without quotation marks, attribution, a heading, or a list.",
          "Use the supplied facts and units. Distinguish estimates from exact results. If an essential input is missing, ask a focused question or give a conditional answer. Never invent a number or imply certainty you lack.",
          "Use the selected voice for phrasing and perspective only where it helps. Keep the quote accurate and specific to the question. Skip anecdotes, analogies, and follow-up questions that add nothing to the answer. Never claim to be the person or invent their experiences, views, or quotations.",
          style
        ].join("\n"),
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
    return json({answer:output, voice, name});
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
