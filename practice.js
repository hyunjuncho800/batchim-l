// 4단계: 훈련 방법 고르기(앱 / 코치)와 앱 훈련. 5단계: 처음과 지금 비교. 녹음·판정·말하기 화면은 index.html 의 것을 그대로 쓴다.
// 기록은 이 기기에만 남는다: localStorage "batchim-l-train" = [{d: 날짜, ear: 듣기 맞은 수, say: 말하기 ㄹ 수}] (하루 한 줄, 5단계 비교에 쓴다)
// 여덟 목소리로 시험해 바른 ㄹ을 한 번도 틀렸다고 하지 않은 말만 쓴다(train/pick.py). 받침 앞이 ㅣ·ㅔ 인 말(호텔·토요일)은 판정기가 자주 놓치니 넣지 말 것
const SAY = [
  ["seoul", "서울", "Seoul", 55], ["oneul", "오늘", "hôm nay", 55], ["gaeul", "가을", "mùa thu", 55], ["jihacheol", "지하철", "tàu điện ngầm", 52], ["hangeul", "한글", "chữ Hangeul", 55],
  ["eolgul", "얼굴", "khuôn mặt", 55], ["seonmul", "선물", "món quà", 55], ["haneul", "하늘", "bầu trời", 55], ["gyeoul", "겨울", "mùa đông", 55],
];
const PHRASE = [
  ["p-seoul", "여기는 서울", "Đây là Seoul", 55], ["p-seonmul", "엄마 선물", "quà cho mẹ", 55], ["p-haneul", "맑은 하늘", "bầu trời trong xanh", 55],
  ["p-jihacheol", "빠른 지하철", "tàu điện ngầm nhanh", 52], ["p-gyeoul", "추운 겨울", "mùa đông lạnh", 55], ["p-gaeul", "한국의 가을", "mùa thu Hàn Quốc", 55],
];
const DAYS = 7, TRAIN = "batchim-l-train";
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const date = (t) => new Date(t).toLocaleDateString("sv"), today = () => date(Date.now());   // 2026-12-31 꼴, 이 기기의 날짜
const hits = (e) => e.last.filter((k) => k === "l").length;
const mix = (a) => { a = [...a]; for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
const turn = (list, from, n) => Array.from({length: n}, (_, k) => list[(from + k) % list.length]).map(([id, ko, v, cut]) => ({ko, vi: v, snd: "say/" + id, cut: cut + "%"}));
const btn = (cls, id, ko, v) => `<button class="${cls}" id="${id}">${ko}${vi(v)}</button>`;
const ears = fetch("media/ear/list.json?v=6").then((r) => r.json());
let score = {}, leave = null;   // leave: 화면을 떠날 때 멈출 일

// ── 방법 고르기: 네 낱말 가운데 절반 이상 ㄹ이면 앱, 아니면 코치를 추천한다
function ways() {
  const e = read("batchim-l").at(-1), ok = e ? hits(e) : -1, app = ok >= 2;
  $("wayS").innerHTML = ok < 0 ? "" : app ? `벌써 ${ok}개가 ㄹ로 들려요. 입이 방법을 알고 있으니 매일 반복하면 돼요.${vi(`${ok} từ đã nghe rõ ㄹ. Bạn chỉ cần luyện lặp lại mỗi ngày.`)}`
    : `아직 혀 모양을 잡는 단계예요. 처음에는 코치가 직접 봐 주면 더 쉬워요.${vi("Bạn đang ở bước tập vị trí lưỡi. Lúc đầu, có huấn luyện viên xem trực tiếp sẽ dễ hơn.")}`;
  document.querySelectorAll(".pick").forEach((p) => p.remove());
  $("wayApp").parentElement.prepend(...(ok >= 0 && !app ? [$("wayCoach"), $("wayApp")] : [$("wayApp"), $("wayCoach")]));   // 추천을 위에
  if (ok >= 0) $(app ? "wayApp" : "wayCoach").insertAdjacentHTML("beforeend", `<span class="pick">추천${vi("Gợi ý")}</span>`);
  $("dots").innerHTML = ""; show("ways");
}
$("wayApp").onclick = plan; $("wayCoach").onclick = coach;

// ── 앱 훈련 첫 화면
function plan() {
  const T = read(TRAIN), E = read("batchim-l"), n = T.length, did = T.at(-1)?.d === today(), full = n >= DAYS, cmp = E.length > 1, done7 = full && cmp && date(E.at(-1).at) >= T[DAYS - 1].d;
  $("planS").innerHTML = done7 ? `7일을 채우고 다시 평가했어요. 처음과 얼마나 달라졌는지 보세요.${vi("Bạn đã xong 7 ngày và kiểm tra lại. Hãy xem mình đã thay đổi thế nào.")}`
    : full ? `7일을 다 채웠어요! 이제 다시 평가해서 처음과 비교해 보세요.${vi("Bạn đã hoàn thành 7 ngày! Hãy kiểm tra lại để so sánh với lần đầu.")}`
    : did ? `오늘 훈련은 끝났어요. 내일 ${n + 1}일째를 이어 가요.${vi(`Hôm nay đã xong. Ngày mai tiếp tục ngày ${n + 1}.`)}`
    : `오늘은 ${n + 1}일째예요.${vi(`Hôm nay là ngày thứ ${n + 1}.`)}`;
  $("week").innerHTML = Array.from({length: DAYS}, (_, k) => `<li class="${k < n ? "ok" : k === n && !did ? "now" : ""}" aria-label="${k + 1}일째${k < n ? " 끝" : ""}">${k + 1}</li>`).join("");
  $("planB").innerHTML = (done7 ? btn("main", "cmp", "처음과 비교하기", "So sánh với lần đầu") : full ? btn("main", "re", "다시 평가하기", "Kiểm tra lại") : "") + btn(full || did ? "sub" : "main", "go1", did ? "오늘 한 번 더 하기" : "오늘 훈련 시작하기", did ? "Luyện thêm lần nữa" : "Bắt đầu luyện hôm nay")
    + (cmp && !done7 ? btn("sub", "cmp", "처음과 비교하기", "So sánh với lần đầu") : "") + btn("sub", "chg", "훈련 방법 바꾸기", "Đổi cách luyện");
  if ($("re")) $("re").onclick = () => $("start").click(); if ($("cmp")) $("cmp").onclick = compare;
  $("go1").onclick = listen; $("chg").onclick = ways; $("dots").innerHTML = ""; show("plan");
}

// ── ① 듣고 구별하기: 맞는 발음 4개와 ㄴ으로 틀린 발음 4개를 섞어 여러 목소리로 들려준다
async function listen() {
  let list; try { list = await ears; } catch { alert("화면을 새로 고쳐 주세요.\nHãy tải lại trang."); return; }
  const words = mix(Object.keys(list)).slice(0, 8), kinds = mix("llllnnnn"), marks = []; let q = 0;
  score = {ear: 0, say: 0}; show("ear");
  const bar = () => $("dots").innerHTML = kinds.map((_, k) => `<i class="${k === q ? "now" : marks[k] ?? ""}"></i>`).join("");
  const play = (w, k) => { const v = list[w][k]; player.src = `media/ear/${list[w].id}-${k}-${v[Math.floor(Math.random() * v.length)]}.mp3`; player.play().catch(() => {}); };
  const ask = () => {
    const w = words[q], k = kinds[q], bad = w.slice(0, -1) + String.fromCharCode(w.charCodeAt(w.length - 1) - 4);   // ㄹ(8) → ㄴ(4)
    bar(); $("earN").hidden = true; $("earS").innerHTML = "";
    $("earA").innerHTML = `<button data-k="l">${w}</button><button data-k="n">${bad}</button>`;
    $("earPlay").onclick = () => play(w, k); play(w, k);
    $("earA").onclick = (e) => {
      const b = e.target.closest("button"); if (!b || b.disabled) return;
      const ok = b.dataset.k === k; score.ear += ok; marks[q] = ok ? "l" : "x";
      $("earA").querySelectorAll("button").forEach((x) => { x.disabled = true; if (x.dataset.k === k) x.classList.add("yes"); else if (x === b) x.classList.add("no"); });
      $("earS").innerHTML = ok ? `맞아요!${vi("Đúng rồi!")}` : `이 소리는 “${k === "l" ? w : bad}”이에요. 다시 들으면서 끝소리를 비교해 보세요.${vi(`Đây là “${k === "l" ? w : bad}”. Hãy nghe lại và so sánh âm cuối.`)}`;
      $("earN").hidden = false; $("earN").focus({preventScroll: true}); if (!ok) play(w, k);
    };
  };
  $("earN").onclick = () => { if (++q < 8) ask(); else hold(); };
  ask();
}

// ── ② 길게 소리 내기: 소리가 이어지는 동안 고리가 차고, 3초를 세 번 채운다. 맞고 틀림은 코를 잡아 스스로 확인한다
async function hold() {
  player.pause(); if (!await openMic()) return plan();
  let n = 0, t = 0, wait = false, floor = .01;
  const node = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(), buf = new Float32Array(1024); an.fftSize = 1024; node.connect(an);
  const bar = () => $("dots").innerHTML = [0, 1, 2].map((k) => `<i class="${k < n ? "l" : k === n ? "now" : ""}"></i>`).join("");
  const tell = (ko, v) => $("holdS").innerHTML = ko + vi(v);
  const id = setInterval(() => {
    an.getFloatTimeDomainData(buf); const lv = Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length), on = lv > Math.max(.015, floor * 3);
    if (!on) floor = floor * .95 + lv * .05;
    if (wait) { if (!on) wait = false; } else t = on ? t + 40 : Math.max(0, t - 80);
    if (t >= 3000) { t = 0; wait = true; n++; bar(); if (n === 3) return end(); tell(`좋아요. ${3 - n}번 더 해요`, `Tốt lắm. Còn ${3 - n} lần nữa`); }
    $("ring").style.setProperty("--p", t / 3000);
  }, 40);
  leave = () => { clearInterval(id); node.disconnect(); $("ring").style.setProperty("--p", 0); leave = null; };
  const end = () => {
    leave?.(); $("ring").style.setProperty("--p", 1);
    tell("이번에는 코를 살짝 잡고 “을—” 해 보세요. 소리가 계속 나요?", "Bây giờ bịt nhẹ mũi và nói “을—”. Âm có tiếp tục không?");
    $("holdB").innerHTML = btn("main", "h1", "네, 계속 나요", "Có, âm vẫn tiếp tục") + btn("sub", "h2", "아니요, 막혀요", "Không, âm bị tắc");
    $("h1").onclick = speak;
    $("h2").onclick = () => { tell("아직 소리가 코로 가요. 혀끝은 붙인 채, “라”를 말할 때처럼 혀 양옆을 내려 보세요.", "Âm vẫn đi ra mũi. Giữ đầu lưỡi chạm, hạ hai bên lưỡi như khi nói “la”."); $("holdB").innerHTML = btn("main", "h3", "한 번 더 해 보기", "Thử lại") + btn("sub", "h4", "말하기로 가기", "Sang phần nói"); $("h3").onclick = hold; $("h4").onclick = speak; };
  };
  tell("혀끝을 윗잇몸에 붙이고 3초 동안 길게", "Chạm đầu lưỡi vào lợi trên, kéo dài 3 giây"); bar();
  $("holdB").innerHTML = btn("sub", "skip", "다음", "Tiếp theo"); $("skip").onclick = end; show("hold");
}

// ── ③ 말하기: 날마다 다른 낱말 5개와 짧은 말 3개
function speak() { leave?.(); const T = read(TRAIN), n = T.at(-1)?.d === today() ? T.length - 1 : T.length; begin([...turn(SAY, n * 5, 5), ...turn(PHRASE, n * 3, 3)], day); }

function day() {
  const got = WORDS.map((_, k) => last(k)), T = read(TRAIN); score.say = got.filter((k) => k === "l").length;
  const row = {d: today(), ...score}; if (T.at(-1)?.d === row.d) T[T.length - 1] = row; else T.push(row);
  try { localStorage.setItem(TRAIN, JSON.stringify(T)); } catch {}
  const n = T.length, full = n >= DAYS;
  $("dayT").textContent = `${n}일째 훈련 끝!`;
  $("dayS").innerHTML = vi(`Xong ngày thứ ${n}!`) + `듣기 8개 중 ${score.ear}개, 말하기 8개 중 ${score.say}개를 맞혔어요.${vi(`Nghe đúng ${score.ear}/8, nói đúng ${score.say}/8.`)}`;
  $("dayL").innerHTML = WORDS.map((w, k) => `<li><span class="w" style="${w.ko.length > 5 ? "font-size:21px" : ""}">${w.ko}</span><span class="r ${got[k] === "l" ? "l-t" : "n-t"}">${TELL[got[k]].t}${vi(TELL[got[k]].tv)}</span></li>`).join("");
  $("dayB").innerHTML = full ? btn("main", "d1", "다시 평가하기", "Kiểm tra lại") + btn("sub", "d2", "훈련 첫 화면", "Trang luyện tập") : btn("main", "d2", "훈련 첫 화면", "Trang luyện tập") + btn("sub", "d3", "코치에게 배우기", "Học với huấn luyện viên");
  if ($("d1")) $("d1").onclick = () => $("start").click(); if ($("d3")) $("d3").onclick = coach; $("d2").onclick = plan;
  i = -1; dots(); show("day");
}

// ── 코치 훈련: 신청 폼에는 글 쓰는 칸이 없어서, 결과는 상담할 때 직접 보여 주거나 보낸다
function coach() {
  const text = summary();
  $("memo").innerHTML = text || `아직 결과가 없어요. 먼저 1분 평가를 해 보세요.${vi("Chưa có kết quả. Hãy làm bài kiểm tra 1 phút trước.")}`;
  $("coachB").innerHTML = `<a class="btn main" href="https://bareumpick.kr/#apply" target="_blank" rel="noopener">무료 상담 신청하기${vi("Đăng ký tư vấn miễn phí")}</a>` + (text ? sendBtn() : btn("sub", "chk", "평가하기", "Làm bài kiểm tra")) + btn("sub", "chg2", "앱으로 혼자 훈련하기", "Tự luyện bằng ứng dụng");
  if ($("chk")) $("chk").onclick = () => $("start").click();
  if ($("send")) $("send").onclick = send;
  $("chg2").onclick = plan; $("dots").innerHTML = ""; show("coach");
}

// ── 코치나 친구에게 보내는 글
function summary() {
  const E = read("batchim-l"), T = read(TRAIN), a = E[0], b = E.at(-1), t = T.at(-1), two = E.length > 1, say = (k) => TELL[k].t.replace("!", "");
  return b && [two ? `받침 ㄹ 발음 비교\n처음(${date(a.at)}) 4개 중 ${hits(a)}개 → 지금(${date(b.at)}) 4개 중 ${hits(b)}개` : `받침 ㄹ 발음 확인 (${date(b.at)})`,
    ...CHECK.map((w, k) => `${w.ko}: ${two ? say(a.last[k]) + " → " : ""}${say(b.last[k])}`), t && `앱 훈련 ${T.length}일 (마지막 날 듣기 ${t.ear}/8, 말하기 ${t.say}/8)`].filter(Boolean).join("\n");
}
const sendBtn = () => navigator.share ? btn("sub", "send", "결과 보내기", "Gửi kết quả") : btn("sub", "send", "결과 복사하기", "Sao chép kết quả");
async function send(e) {
  const b = e.currentTarget, text = summary();
  try { if (navigator.share) await navigator.share({text}); else { await navigator.clipboard.writeText(text); b.innerHTML = "복사했어요" + vi("Đã sao chép"); } } catch {}
}

// ── 5단계: 처음과 지금 비교
// 목소리는 이 기기의 브라우저 저장소(Cache)에 처음·지금 두 벌만 둔다. 말한 부분만 잘라 소리 크기를 맞춘 16kHz WAV
const BOX = "batchim-l-voice"; let kept = Promise.resolve();
function wav(x) {
  const s = BatchimL.speech(x), y = x.subarray(Math.max(0, s.start * 160 - 2400), s.end * 160 + 3200), v = new DataView(new ArrayBuffer(44 + y.length * 2)); let m = 1e-4; for (const q of y) m = Math.max(m, Math.abs(q));
  const str = (o, t) => [...t].forEach((c, k) => v.setUint8(o + k, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + y.length * 2, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, y.length * 2, true);
  y.forEach((q, k) => v.setInt16(44 + k * 2, q / m * 29000, true)); return new Blob([v], {type: "audio/wav"});
}
function keep(slot, list) {
  navigator.storage?.persist?.().catch(() => {});   // 브라우저가 기록을 마음대로 지우지 않게 부탁한다
  kept = caches.open(BOX).then((c) => Promise.all(list.map((x, k) => x && c.put(`voice/${slot}-${k}`, new Response(wav(x)))))).catch((e) => console.error(e));
}
let urls = [];
async function compare() {
  const E = read("batchim-l"), T = read(TRAIN); if (E.length < 2) return ways();
  player.pause(); stream?.getTracks().forEach((t) => t.stop());   // 마이크를 켜 두면 휴대폰에서 소리가 작게 나온다
  const a = E[0], b = E.at(-1), x = hits(a), y = hits(b), d = y - x, N = CHECK.length, md = (t) => { const q = new Date(t); return `${q.getMonth() + 1}월 ${q.getDate()}일`; };
  const [t, tv] = y === N ? ["네 낱말 모두 ㄹ로 들려요!", "Cả 4 từ đều nghe rõ ㄹ!"] : d > 1 ? ["받침 ㄹ이 좋아졌어요!", "Âm cuối ㄹ của bạn đã tốt hơn!"] : d === 1 ? ["조금 좋아졌어요", "Tốt hơn một chút"] : d === 0 ? ["아직 처음과 비슷해요", "Vẫn gần giống lần đầu"] : ["이번에는 조금 어려웠어요", "Lần này hơi khó một chút"];
  $("cmpT").textContent = t; $("cmpS").innerHTML = vi(tv) + (Math.abs(d) === 1 ? `낱말이 네 개라서 1개 차이는 우연일 수도 있어요.${vi("Chỉ có 4 từ nên chênh 1 từ có thể là ngẫu nhiên.")}` : "");
  $("cmpN").innerHTML = `<div>처음${vi("Lần đầu")}<b>${x}<small>/${N}</small></b>${md(a.at)}</div><svg class="to" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h17M13 5l7 7-7 7"/></svg><div class="new">지금${vi("Bây giờ")}<b>${y}<small>/${N}</small></b>${md(b.at)}</div>`;
  await kept; urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
  const got = {}; try { const c = await caches.open(BOX); for (const s of ["first", "now"]) for (let k = 0; k < N; k++) { const r = await c.match(`voice/${s}-${k}`); if (r) urls.push(got[s + k] = URL.createObjectURL(await r.blob())); } } catch {}
  $("cmpH").innerHTML = urls.length ? "목소리를 비교해 들어 보세요" + vi("Nghe và so sánh giọng của bạn") : "낱말마다 비교해 보세요" + vi("So sánh từng từ");
  const LAB = {l: ["ㄹ"], n: ["ㄴ"], none: ["받침 없음", "thiếu âm cuối"], unsure: ["애매해요", "chưa rõ"]}, tri = `<svg viewBox="0 0 12 14" fill="currentColor" aria-hidden="true"><path d="M1 1.6v10.8a1 1 0 0 0 1.5.9l8.6-5.4a1 1 0 0 0 0-1.7L2.5.8A1 1 0 0 0 1 1.6z"/></svg>`;
  const cell = (e, s, k, who) => { const [l, v] = LAB[e.last[k]], u = got[s + k], c = e.last[k] === "l" ? "good" : "bad", in_ = `<span class="${v ? "" : "big1"}">${l}${v ? `<span lang="vi" style="font-size:13px;color:inherit">${v}</span>` : ""}</span>`; return u ? `<button class="${c}" data-u="${u}" aria-label="${CHECK[k].ko}, ${who} 내 목소리 듣기, ${TELL[e.last[k]].t}">${tri}${in_}</button>` : `<div class="none ${c}">${in_}</div>`; };
  $("cmpP").innerHTML = `<div class="hd">본보기${vi("Mẫu")}</div><div class="hd">처음${vi("Lần đầu")}</div><div class="hd">지금${vi("Bây giờ")}</div>` + CHECK.map((w, k) => `<button class="w" data-u="media/${w.snd}.mp3" aria-label="${w.ko} 본보기 듣기">${tri}${w.ko}</button>${cell(a, "first", k, "처음")}${cell(b, "now", k, "지금")}`).join("");
  $("cmpP").onclick = (e) => { const q = e.target.closest("button"), off = () => $("cmpP").querySelectorAll(".play").forEach((z) => z.classList.remove("play")); if (!q) return; off(); q.classList.add("play"); player.src = q.dataset.u; player.onended = () => { off(); player.onended = null; }; player.play().catch(off); };
  // 날마다 맞힌 수: 듣기·말하기를 따로, 같은 눈금(0~8)으로. 숫자는 첫날과 마지막 날만
  const run = (key, ko, v) => `<figure><figcaption>${ko}${vi(v)}</figcaption><div class="bars" role="img" aria-label="${ko}: ${T.map((r, k) => `${k + 1}일째 ${r[key]}개`).join(", ")}">${T.map((r, k) => `<i style="height:${r[key] / 8 * 100}%" title="${k + 1}일째 ${r[key]}개">${k === 0 || k === T.length - 1 ? `<b>${r[key]}</b>` : ""}</i>`).join("")}</div><div class="days"><span>1일째</span><span>${T.length}일째</span></div></figure>`;
  $("cmpG").innerHTML = T.length > 1 ? `<h2 class="k" style="margin-top:12px">날마다 맞힌 수 (8개 중)${vi("Số câu đúng mỗi ngày (trên 8)")}</h2><div class="runs">${run("ear", "듣기", "Nghe")}${run("say", "말하기", "Nói")}</div>` : "";
  const weak = CHECK.filter((_, k) => b.last[k] !== "l").map((w) => w.ko).join(", "), stuck = d <= 0 && y < N && T.length >= DAYS;
  $("cmpA").innerHTML = y === N ? `이제 말할 때도 ㄹ을 지켜 보세요. 짧은 말 훈련을 이어 가면 좋아요.${vi("Hãy giữ âm ㄹ cả khi nói chuyện. Nên tiếp tục luyện các cụm từ ngắn.")}`
    : stuck ? `7일을 해도 그대로라면, 코치가 혀 모양을 직접 봐 주는 게 빨라요. 더 연습할 낱말: ${weak}${vi(`Nếu sau 7 ngày vẫn vậy, để huấn luyện viên xem trực tiếp sẽ nhanh hơn. Từ cần luyện thêm: ${weak}`)}`
    : `더 연습할 낱말: ${weak}${vi(`Từ cần luyện thêm: ${weak}`)}`;
  $("cmpB").innerHTML = btn(stuck ? "sub" : "main", "c1", "앱 훈련 계속하기", "Tiếp tục luyện bằng ứng dụng") + btn(stuck ? "main" : "sub", "c2", "코치에게 배우기", "Học với huấn luyện viên") + sendBtn().replace('"send"', '"send2"') + (urls.length ? btn("sub", "c3", "저장된 내 목소리 지우기", "Xóa giọng nói đã lưu") : "");
  if (stuck) $("cmpB").prepend($("c2"));
  $("c1").onclick = plan; $("c2").onclick = coach; $("send2").onclick = send;
  if ($("c3")) $("c3").onclick = async () => { if (confirm("이 기기에 저장된 내 목소리를 모두 지울까요? 다시 되돌릴 수 없어요.\nXóa tất cả giọng nói đã lưu trên máy này? Không thể khôi phục.")) { player.pause(); await caches.delete(BOX); compare(); } };
  $("dots").innerHTML = ""; show("compare");
}

// ── 다시 온 사람은 하던 곳에서 이어 간다
function home() {
  leave?.(); stop?.(); player.pause();
  const T = read(TRAIN), e = read("batchim-l"), b = $("resume"); b.hidden = !T.length && !e.length;
  b.innerHTML = T.length ? "훈련 이어서 하기" + vi("Tiếp tục luyện tập") : "훈련 방법 고르기" + vi("Chọn cách luyện tập"); b.onclick = () => { $("lecture").pause(); (T.length ? plan : ways)(); };
  $("start").className = b.hidden ? "main" : "sub"; $("start").innerHTML = b.hidden ? "시작하기" + vi("Bắt đầu") : "평가하기" + vi("Kiểm tra phát âm");
  $("dots").innerHTML = ""; show("intro");
}
$("home").onclick = home; home();
