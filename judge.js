// 받침 ㄹ 판정기: 16kHz 소리 → 멜 → 음성 인코더(Whisper tiny 앞쪽 층, MIT) → ㄹ / 비음(ㄴ·ㅁ·ㅇ) / 받침 없음
// 휴대폰 안에서만 계산한다. train/train.py 의 window()·mel()·Net 과 계산이 같아야 한다 (train/words.sh 로 검사).
(function (root) {
  const HOP = 160, N = 400, LEN = 12800, TAIL = 3200, FR = 80, D = 384, T = 40;
  const hann = Float64Array.from({length: N}, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  const COS = Float64Array.from({length: N}, (_, i) => Math.cos(2 * Math.PI * i / N)), SIN = Float64Array.from({length: N}, (_, i) => Math.sin(2 * Math.PI * i / N));
  const hz = (m) => m < 15 ? m * 200 / 3 : 1000 * Math.exp(Math.log(6.4) / 27 * (m - 15)), top = 15 + 27 / Math.log(6.4) * Math.log(8);
  const P = Array.from({length: 82}, (_, i) => hz(top * i / 81));
  const bank = Array.from({length: 80}, (_, b) => Float64Array.from({length: 201}, (_, k) => Math.max(0, Math.min((k * 40 - P[b]) / (P[b + 1] - P[b]), (P[b + 2] - k * 40) / (P[b + 2] - P[b + 1]))) * 2 / (P[b + 2] - P[b])));

  function load(buf) {                                       // model.bin → 숫자표
    const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), w = {};
    for (const [k, [at, shape, q]] of Object.entries(h.t)) {
      const size = shape.reduce((a, b) => a * b), o = 4 + n + at;
      if (!q) { w[k] = new Float32Array(buf, o, size); continue; }
      const s = new Float32Array(buf, o, shape[0]), v = new Int8Array(buf, o + shape[0] * 4, size), c = size / shape[0];
      w[k] = Float32Array.from(v, (x, i) => x * s[(i / c) | 0]);
    }
    return {...h, w};
  }
  const db = (x) => Float64Array.from({length: Math.max(0, Math.floor((x.length - N) / HOP) + 1)}, (_, t) => { let e = 0; for (let i = 0; i < N; i++) e += x[t * HOP + i] ** 2; return 10 * Math.log10(e / N + 1e-10); });
  // 말소리의 시작·끝 프레임: 가장 큰 곳보다 25dB 작은 곳까지. 0.05초도 안 되는 딸깍 소리는 끝으로 치지 않는다
  function speech(x) {
    const e = db(x); let mx = -100; for (const v of e) mx = Math.max(mx, v);
    let a = 0, b = e.length - 1; const on = (i) => e[i] >= mx - 25; while (a < b && !on(a)) a++;
    for (let run = 0, i = b; i >= a; i--) { run = on(i) ? run + 1 : 0; if (run === 5) { b = i + 4; break; } }
    const floor = Array.from(e).sort((p, q) => p - q)[Math.floor(e.length * .1)] ?? -100;
    return {start: a, end: b, top: mx, floor, frames: b - a + 1, n: e.length};
  }
  function cut(x, s) {                                       // 끝나기 전 0.6초 + 조용한 뒤 0.2초
    const e = Math.min(s.end + 2, s.n - 1) * HOP + N, z = x.subarray(Math.max(0, e - LEN + TAIL), e), y = new Float32Array(LEN); y.set(z, LEN - TAIL - z.length);
    let m = 0; for (const v of y) m = Math.max(m, Math.abs(v)); return y.map((v) => v / (m + 1e-4) * .5);
  }
  function mel(y) {
    const out = new Float32Array(80 * FR), f = new Float64Array(N), p = new Float64Array(201); let mx = -10;
    for (let t = 0; t < FR; t++) {
      for (let i = 0; i < N; i++) f[i] = (y[t * HOP - 200 + i] || 0) * hann[i];
      for (let k = 0; k <= 200; k++) { let a = 0, b = 0; for (let i = 0, j = 0; i < N; i++) { a += f[i] * COS[j]; b += f[i] * SIN[j]; j += k; if (j >= N) j -= N; } p[k] = a * a + b * b; }
      for (let b = 0; b < 80; b++) { let s = 0; for (let k = 0; k <= 200; k++) s += bank[b][k] * p[k]; mx = Math.max(mx, out[b * FR + t] = Math.log10(Math.max(s, 1e-10))); }
    }
    return out.map((v) => (Math.max(v, mx - 8) + 4) / 4);    // [80칸][80프레임]
  }
  const erf = (x) => { const a = Math.abs(x), t = 1 / (1 + .3275911 * a), y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-a * a); return x < 0 ? -y : y; };
  const gelu = (x) => { for (let i = 0; i < x.length; i++) x[i] *= .5 * (1 + erf(x[i] * Math.SQRT1_2)); return x; };
  function mul(x, w, b, I, O) {                              // [T][I] × [I][O] + b
    const n = x.length / I, y = new Float32Array(n * O);
    for (let t = 0; t < n; t++) { const r = y.subarray(t * O, t * O + O); if (b) r.set(b); for (let i = 0; i < I; i++) { const a = x[t * I + i], q = i * O; for (let o = 0; o < O; o++) r[o] += a * w[q + o]; } }
    return y;
  }
  function norm(x, s, b) { const y = new Float32Array(x.length); for (let t = 0; t < x.length; t += D) { let m = 0, v = 0; for (let i = 0; i < D; i++) m += x[t + i]; m /= D; for (let i = 0; i < D; i++) v += (x[t + i] - m) ** 2; v = Math.sqrt(v / D + 1e-5); for (let i = 0; i < D; i++) y[t + i] = (x[t + i] - m) / v * s[i] + b[i]; } return y; }
  function conv(x, w, b, I, O, step) {                       // x[I][n], w[O][I][3] → [O][n/step]
    const n = x.length / I, m = Math.ceil(n / step), y = new Float32Array(O * m);
    for (let o = 0; o < O; o++) { const r = y.subarray(o * m, o * m + m).fill(b[o]); for (let i = 0; i < I; i++) for (let k = 0; k < 3; k++) { const a = w[(o * I + i) * 3 + k]; for (let t = 0; t < m; t++) { const j = t * step + k - 1; if (j >= 0 && j < n) r[t] += a * x[i * n + j]; } } }
    return y;
  }
  const flip = (x, R) => { const C = x.length / R, y = new Float32Array(x.length); for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) y[c * R + r] = x[r * C + c]; return y; };
  const add = (x, y) => { for (let i = 0; i < x.length; i++) x[i] += y[i]; return x; };
  function attend(q, k, v) {                                 // 머리 6개 × 64
    const y = new Float32Array(T * D), s = new Float64Array(T);
    for (let h = 0; h < D; h += 64) for (let a = 0; a < T; a++) {
      let mx = -1e9, z = 0; for (let b = 0; b < T; b++) { let d = 0; for (let i = h; i < h + 64; i++) d += q[a * D + i] * k[b * D + i]; mx = Math.max(mx, s[b] = d / 8); }
      for (let b = 0; b < T; b++) z += s[b] = Math.exp(s[b] - mx);
      for (let b = 0; b < T; b++) { const c = s[b] / z; for (let i = h; i < h + 64; i++) y[a * D + i] += c * v[b * D + i]; }
    }
    return y;
  }
  function run(m, {w, layers, temp}) {
    let x = gelu(conv(gelu(conv(m, w.c1w, w.c1b, 80, D, 1)), w.c2w, w.c2b, D, D, 2)); x = add(flip(x, D), w.pos);
    for (let i = 0; i < layers; i++) {
      let y = norm(x, w["as" + i], w["at" + i]); add(x, mul(attend(mul(y, w["qw" + i], w["qb" + i], D, D), mul(y, w["kw" + i], null, D, D), mul(y, w["vw" + i], w["vb" + i], D, D)), w["ow" + i], w["ob" + i], D, D));
      y = norm(x, w["ms" + i], w["mt" + i]); add(x, mul(gelu(mul(y, w["fw" + i], w["fb" + i], D, 1536)), w["gw" + i], w["gb" + i], 1536, D));
    }
    x = gelu(mul(norm(x, w["n.weight"], w["n.bias"]), w.aT ??= flip(w["a.weight"], 48), w["a.bias"], D, 48));
    x = mul(flip(gelu(conv(flip(x, T), w["b.weight"], w["b.bias"], 48, 48, 1)), 48), w.cT ??= flip(w["c.weight"], 3), w["c.bias"], 48, 3);
    const z = [0, 1, 2].map((c) => { let mx = -1e9, s = 0; for (let t = 0; t < T; t++) mx = Math.max(mx, x[t * 3 + c]); for (let t = 0; t < T; t++) s += Math.exp(x[t * 3 + c] - mx); return mx + Math.log(s); });
    const mx = Math.max(...z), e = z.map((v) => Math.exp((v - mx) / temp)), s = e[0] + e[1] + e[2]; return e.map((v) => v / s);
  }
  // 결과 kind: l(ㄹ) n(비음) none(받침 없음) unsure(애매함) quiet(소리가 작거나 너무 짧음)
  // model.sure = [ㄹ이라고 할 기준, 틀렸다고 할 기준]: 바르게 말한 사람에게 틀렸다고 하지 않으려고 뒤쪽이 더 높다
  function judge(x, model) {
    const s = speech(x);
    if (!s.n || s.top < -45 || s.top - s.floor < 12 || s.frames < 12) return {kind: "quiet"};
    const p = run(mel(cut(x, s)), model), k = p.indexOf(Math.max(...p));
    return {kind: p[k] < model.sure[k ? 1 : 0] ? "unsure" : ["l", "n", "none"][k], p};
  }
  const api = {load, judge, speech, cut, mel, run};
  if (typeof module !== "undefined") module.exports = api; else root.BatchimL = api;
})(this);
