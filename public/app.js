const $ = id => document.getElementById(id);
const cards = [...$("voices").querySelectorAll(".voice")];
const names = Object.fromEntries(cards.map(card => [
  card.querySelector("input").value, card.querySelector("strong").textContent
]));
const selection = () => $("studio").elements.voice.value;
function updatePicker() {
  const expanded = $("toggle-voices").getAttribute("aria-expanded") === "true";
  const selected = cards.find(card => card.querySelector("input").checked);
  const visible = cards.slice(0, 3);
  if (!visible.includes(selected)) visible[2] = selected;
  for (const card of cards) card.hidden = !expanded && !visible.includes(card);
  $("toggle-voices").textContent = expanded ? "Show fewer people" : "Show all " + cards.length + " people";
}
$("toggle-voices").onclick = () => {
  const toggle = $("toggle-voices");
  toggle.setAttribute("aria-expanded", String(toggle.getAttribute("aria-expanded") !== "true"));
  updatePicker();
};
$("voices").addEventListener("change", updatePicker);
updatePicker();
const wave = document.querySelector(".wave");
for (let i = 0; i < 46; i++) {
  const bar = document.createElement("i");
  const t = i / 45;
  bar.style.height = (5 + Math.sin(Math.PI*t)**.7 * (12 + 54 * Math.cos(t*13)**2)) + "px";
  wave.append(bar);
}
let busy = false;
let draftVoice = "";
function updateVoice() {
  const responder = names[draftVoice || selection()];
  $("reply-title").textContent = responder + "’s reply";
  $("tag").textContent = "AI · " + responder + " style";
  if (!busy) $("generate").lastChild.textContent = " Ask " + names[selection()];
}
$("studio").addEventListener("change", updateVoice);
updateVoice();
$("example").onclick = () => {
  $("question").value = "I have a prototype and one week before launch. What should I focus on first?";
  $("question").setCustomValidity("");
  $("question").focus();
};
function finish(message) {
  busy = false;
  $("generate").disabled = false;
  updateVoice();
  $("status").textContent = message;
  $("studio").removeAttribute("aria-busy");
  $("copy").disabled = !$("draft").value.trim();
}
$("studio").onsubmit = async event => {
  event.preventDefault();
  if (busy) return;
  const question = $("question").value.trim();
  if (!question) {
    $("question").setCustomValidity("Enter your question.");
    $("question").reportValidity();
    return;
  }
  const voice = selection();
  busy = true;
  $("generate").disabled = true;
  $("generate").lastChild.textContent = " Answering…";
  $("status").textContent = "Thinking…";
  $("studio").setAttribute("aria-busy","true");
  try {
    const response = await fetch("/api/answer", {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({voice, question})
    });
    const data = await response.json();
    if (!response.ok) { finish(data.error || "Couldn’t generate an answer. Try again."); return; }
    draftVoice = voice;
    $("draft").value = data.answer;
    $("draft").hidden = false;
    $("empty").hidden = true;
    finish("Answer ready");
    if (matchMedia("(max-width:620px)").matches) $("draft").scrollIntoView({block:"center"});
  } catch { finish("Couldn’t reach the answer service. Refresh the page and try again."); }
};
$("question").oninput = () => $("question").setCustomValidity("");
$("draft").oninput = () => { $("copy").disabled = !$("draft").value.trim(); $("status").textContent = ""; };
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("draft").value);
    $("status").textContent = "Copied to clipboard";
  } catch {
    $("draft").focus(); $("draft").select();
    $("status").textContent = "Answer selected. Use your device’s Copy command.";
  }
};
$("credits").onclick = async () => {
  $("photos").showModal();
  if ($("sources").children.length) return;
  const credits = await (await fetch("portraits.json")).json();
  for (const [name,[artist,license,licenseUrl],source] of credits) {
    const item = document.createElement("li");
    const photo = document.createElement("a");
    photo.href = source; photo.textContent = name.replaceAll("_"," ");
    const terms = document.createElement(licenseUrl ? "a" : "span");
    if (licenseUrl) terms.href = licenseUrl;
    terms.textContent = license;
    item.append(photo, " · " + artist + " · ", terms);
    $("sources").append(item);
  }
};
