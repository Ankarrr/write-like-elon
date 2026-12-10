const $ = id => document.getElementById(id);
const names = {elon:"Elon Musk", jensen:"Jensen Huang", steve:"Steve Jobs"};
const selection = () => $("studio").elements.voice.value;
const wave = document.querySelector(".wave");
for (let i = 0; i < 46; i++) {
  const bar = document.createElement("i");
  const t = i / 45;
  bar.style.height = (5 + Math.sin(Math.PI*t)**.7 * (12 + 54 * Math.cos(t*13)**2)) + "px";
  wave.append(bar);
}
let busy = false;
let draftVoice = "";
const updateTag = () => $("tag").textContent = names[draftVoice || selection()] + " style";
$("studio").addEventListener("change", updateTag);
$("example").onclick = () => {
  $("incoming").value = "Can we launch the new dashboard on Friday?";
  $("notes").value = "Friday is too soon. Test it with three customers first, then decide on Monday.";
  $("notes").setCustomValidity("");
  $("notes").focus();
};
function finish(message) {
  busy = false;
  $("generate").disabled = false;
  $("generate").innerHTML = '<span aria-hidden="true">✦</span> Generate reply';
  $("status").textContent = message;
  $("studio").removeAttribute("aria-busy");
  $("copy").disabled = !$("draft").value.trim();
}
$("studio").onsubmit = async event => {
  event.preventDefault();
  if (busy) return;
  const notes = $("notes").value.trim();
  if (!notes) {
    $("notes").setCustomValidity("Add a point you want to make.");
    $("notes").reportValidity();
    return;
  }
  const voice = selection();
  busy = true;
  $("generate").disabled = true;
  $("generate").textContent = "Generating…";
  $("status").textContent = "Writing with OpenAI…";
  $("studio").setAttribute("aria-busy","true");
  try {
    const response = await fetch("/api/reply", {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({voice, notes, incoming:$("incoming").value.trim()})
    });
    const data = await response.json();
    if (!response.ok) { finish(data.error || "Couldn’t generate a reply. Try again."); return; }
    draftVoice = voice;
    updateTag();
    $("draft").value = data.reply;
    $("draft").hidden = false;
    $("empty").hidden = true;
    finish("Draft ready");
    if (matchMedia("(max-width:620px)").matches) $("draft").scrollIntoView({block:"center"});
  } catch { finish("Couldn’t reach the reply service. Refresh the page and try again."); }
};
$("notes").oninput = () => $("notes").setCustomValidity("");
$("draft").oninput = () => { $("copy").disabled = !$("draft").value.trim(); $("status").textContent = ""; };
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("draft").value);
    $("status").textContent = "Copied to clipboard";
  } catch {
    $("draft").focus(); $("draft").select();
    $("status").textContent = "Draft selected. Use your device’s Copy command.";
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
    const terms = document.createElement("a"); terms.href = licenseUrl; terms.textContent = license;
    item.append(photo, " · " + artist + " · ", terms);
    $("sources").append(item);
  }
};
