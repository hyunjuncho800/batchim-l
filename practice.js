// 4단계: 훈련 방법 고르기(앱 / 코치)와 앱 훈련. 녹음·판정·말하기 화면은 index.html 의 것을 그대로 쓴다.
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
const today = () => new Date().toLocaleDateString("sv");   // 2026-12-31 꼴, 이 기기의 날짜
const mix = (a) => { a = [...a]; for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
const turn = (list, from, n) => Array.from({length: n}, (_, k) => list[(from + k) % list.length]).map(([id, ko, v, cut]) => ({ko, vi: v, snd: "say/" + id, cut: cut + "%"}));
const btn = (cls, id, ko, v) => `<button class="${cls}" id="${id}">${ko}${vi(v)}</button>`;
const ears = fetch("media/ear/list.json").then((r) => r.json());
let score = {}, leave = null;   // leave: 화면을 떠날 때 멈출 일

// ── 방법 고르기: 네 낱말 가운데 절반 이상 ㄹ이면 앱, 아니면 코치를 추천한다
function ways() {
  const e = read("batchim-l").at(-1), ok = e ? e.last.filter((k) => k === "l").length : -1, app = ok >= 2;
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
  const T = read(TRAIN), n = T.length, did = T.at(-1)?.d === today();
  $("planS").innerHTML = n >= DAYS ? `7일을 다 채웠어요! 이제 다시 평가해서 처음과 비교해 보세요.${vi("Bạn đã hoàn thành 7 ngày! Hãy kiểm tra lại để so sánh với lần đầu.")}`
    : did ? `오늘 훈련은 끝났어요. 내일 ${n + 1}일째를 이어 가요.${vi(`Hôm nay đã xong. Ngày mai tiếp tục ngày ${n + 1}.`)}`
    : `오늘은 ${n + 1}일째예요.${vi(`Hôm nay là ngày thứ ${n + 1}.`)}`;
  $("week").innerHTML = Array.from({length: DAYS}, (_, k) => `<li class="${k < n ? "ok" : k === n && !did ? "now" : ""}" aria-label="${k + 1}일째${k < n ? " 끝" : ""}">${k + 1}</li>`).join("");
  $("planB").innerHTML = (n >= DAYS ? btn("main", "re", "다시 평가하기", "Kiểm tra lại") : "") + btn(n >= DAYS || did ? "sub" : "main", "go1", did ? "오늘 한 번 더 하기" : "오늘 훈련 시작하기", did ? "Luyện thêm lần nữa" : "Bắt đầu luyện hôm nay") + btn("sub", "chg", "훈련 방법 바꾸기", "Đổi cách luyện");
  if ($("re")) $("re").onclick = () => $("start").click();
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
  const e = read("batchim-l").at(-1), T = read(TRAIN), t = T.at(-1);
  const text = e && [`받침 ㄹ 발음 확인 (${new Date(e.at).toLocaleDateString("sv")})`, ...CHECK.map((w, k) => `${w.ko}: ${TELL[e.last[k]].t}`), t && `앱 훈련 ${T.length}일 (마지막 날 듣기 ${t.ear}/8, 말하기 ${t.say}/8)`].filter(Boolean).join("\n");
  $("memo").innerHTML = text || `아직 결과가 없어요. 먼저 1분 평가를 해 보세요.${vi("Chưa có kết quả. Hãy làm bài kiểm tra 1 phút trước.")}`;
  $("coachB").innerHTML = `<a class="btn main" href="https://bareumpick.kr/#apply" target="_blank" rel="noopener">무료 상담 신청하기${vi("Đăng ký tư vấn miễn phí")}</a>` + (text ? btn("sub", "send", navigator.share ? "결과 보내기" : "결과 복사하기", navigator.share ? "Gửi kết quả" : "Sao chép kết quả") : btn("sub", "chk", "평가하기", "Làm bài kiểm tra")) + btn("sub", "chg2", "앱으로 혼자 훈련하기", "Tự luyện bằng ứng dụng");
  if ($("chk")) $("chk").onclick = () => $("start").click();
  if ($("send")) $("send").onclick = async () => {
    try { if (navigator.share) await navigator.share({text}); else { await navigator.clipboard.writeText(text); $("send").innerHTML = "복사했어요" + vi("Đã sao chép"); } } catch {}
  };
  $("chg2").onclick = plan; $("dots").innerHTML = ""; show("coach");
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
