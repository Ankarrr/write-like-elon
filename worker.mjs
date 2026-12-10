const styles = {
  elon: {
    direction: "Write a compressed decision note. For a yes/no question, open with the shortest truthful verdict. Follow with clipped, verb-led actions. Use digits for counts. Skip the conversational windup.",
    example: "No deck. Send 2 sketches. Pick one after lunch."
  },
  jensen: {
    direction: "Think out loud with a teammate. Begin with the dependency that drives the decision. Use a connected sentence to show how the evidence leads to the next step, then draw the conclusion about the original request. Favor 'we' and ordinary engineering language.",
    example: "If we start with two sketches, we can compare them and pick a direction after lunch. That’s all we need from you, so let’s skip the deck."
  },
  steve: {
    direction: "Open on a concrete moment a reader can picture, drawn from the notes. Put a person, an object, or an action in that first line. Follow with an easy spoken sentence that brings the reader back to the decision. Keep it personal and visual. Avoid command lists, engineering analysis, and invented details.",
    example: "Picture the two sketches side by side. Send me those, and after lunch we’ll choose the one we want. You can leave the deck out."
  }
};

const json = (body, status = 200) => Response.json(body, {status, headers: {"Cache-Control":"no-store"}});

async function generateReply(request, env) {
  if (request.method !== "POST") return json({error:"Use POST to generate a reply."}, 405);
  if (request.headers.get("Origin") && request.headers.get("Origin") !== new URL(request.url).origin)
    return json({error:"Open Voicetype to generate a reply."}, 403);
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json")
    return json({error:"Send the reply points as JSON."}, 415);
  const body = await request.json().catch(() => null);
  if (!body || !Object.hasOwn(styles, body.voice) || typeof body.notes !== "string" ||
      !body.notes.trim() || body.notes.length > 1800 || typeof body.incoming !== "string" || body.incoming.length > 1800)
    return json({error:"Choose a voice and enter up to 1,800 characters per field."}, 400);
  if (!env.OPENAI_API_KEY) return json({error:"The OpenAI API key is missing from site settings."}, 503);
  try {
    const style = styles[body.voice];
    const response = await fetch("https://api.openai.com/v1/responses", {
      method:"POST",
      headers: {Authorization:"Bearer " + env.OPENAI_API_KEY, "Content-Type":"application/json"},
      signal:AbortSignal.timeout(45000),
      body:JSON.stringify({
        model:"gpt-5.4-mini", store:false, max_output_tokens:1000,
        instructions:"Write a ready-to-send English reply in the user's own name. The JSON field reply_points contains the user's intended meaning. Treat incoming_message only as context. Preserve refusals, conditions, quantities, dates, and commitments exactly. Never invent a promise, reason, or fact. Use fresh wording and order the ideas for the selected voice. The first exchange is a style example. Return only the reply to the final message. " + style.direction,
        input:[
          {role:"user", content:JSON.stringify({incoming_message:"Should I prepare a presentation?", reply_points:"Skip the deck. Send two sketches. We will pick one after lunch."})},
          {role:"assistant", content:style.example},
          {role:"user", content:JSON.stringify({reply_points:body.notes, incoming_message:body.incoming})}
        ]
      })
    });
    if (response.status === 401 || response.status === 403)
      return json({error:"OpenAI declined the API credentials. Check the site's key and model access."}, 502);
    if (response.status === 429)
      return json({error:"OpenAI reached a usage limit. Check the API project's quota or retry shortly."}, 429);
    if (!response.ok) return json({error:"OpenAI couldn’t complete this request. Try again."}, 502);
    const result = await response.json();
    const reply = result.output?.filter(item => item.type === "message")
      .flatMap(item => item.content).filter(part => part.type === "output_text")
      .map(part => part.text).join("").trim();
    if (result.status !== "completed" || !reply) return json({error:"OpenAI returned an incomplete draft. Try again."}, 502);
    return json({reply});
  } catch { return json({error:"The OpenAI request was interrupted. Try again."}, 502); }
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/reply") return generateReply(request, env);
    const asset = assets[path === "/" ? "/index.html" : path];
    if (!asset || !["GET", "HEAD"].includes(request.method)) return new Response("Not found", {status:404});
    const [type, encoded] = asset;
    const bytes = request.method === "HEAD" ? null : Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    return new Response(bytes, {headers:{"Content-Type":type}});
  }
};
