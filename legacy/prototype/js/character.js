/*
 * 女の子キャラクターの SVG 描画
 * Character.render(parts) で、各パーツの段階 (0〜3) に応じた SVG 文字列を返す。
 * 座標系は viewBox 0 0 240 260、顔の中心線は x=120。
 */
(function (root) {
  'use strict';

  let uidSeq = 0;

  const HAIR = [
    { base: '#2a2220', shade: '#171211', brow: '#2a2220' }, // ボサボサ黒髪
    { base: '#2e2422', shade: '#1a1413', brow: '#3a2c28' }, // まとめ髪
    { base: '#8b5b3b', shade: '#6a4129', brow: '#6a4129' }, // ゆるふわ茶髪
    { base: '#d8b08a', shade: '#b48a64', brow: '#9a7252' }, // ミルクティー
  ];
  const SKIN = ['#ecd0bc', '#f5dac8', '#f8dfcf', '#fbe4d6'];
  const SKIN_SHADE = ['#d6b29c', '#e5bfaa', '#e9c3b0', '#ecc6b5'];

  // 左右対称パーツ用：x=120 を軸に反転
  function mirror(svg) {
    return '<g transform="matrix(-1 0 0 1 240 0)">' + svg + '</g>';
  }

  function hexToRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function lerpColor(a, b, t) {
    const ca = hexToRgb(a), cb = hexToRgb(b);
    const c = ca.map(function (v, i) { return Math.round(v + (cb[i] - v) * t); });
    return 'rgb(' + c.join(',') + ')';
  }

  function star(x, y, r, fill, op) {
    const s = r / 8;
    return '<path transform="translate(' + x + ' ' + y + ') scale(' + s + ')" d="M0 -8 Q1 -1 8 0 Q1 1 0 8 Q-1 1 -8 0 Q-1 -1 0 -8Z" fill="' + fill + '" opacity="' + op + '"/>';
  }

  /* ---------- 背景 ---------- */
  const SPARKLE_POS = [
    [30, 40, 9], [210, 50, 8], [22, 150, 7], [218, 140, 9], [44, 96, 6],
    [198, 100, 6], [62, 22, 7], [178, 22, 6], [18, 214, 8], [222, 212, 7],
  ];

  function background(sc, max, id) {
    const t = sc / max;
    let s = '<defs>' +
      '<linearGradient id="' + id + '-bg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + lerpColor('#e7e4e2', '#ffd6ea', t) + '"/>' +
      '<stop offset="1" stop-color="' + lerpColor('#d6d3da', '#e3d2ff', t) + '"/>' +
      '</linearGradient>' +
      '<radialGradient id="' + id + '-halo">' +
      '<stop offset="0" stop-color="#fff8d6" stop-opacity=".95"/>' +
      '<stop offset=".55" stop-color="#ffe28a" stop-opacity=".45"/>' +
      '<stop offset="1" stop-color="#ffe28a" stop-opacity="0"/>' +
      '</radialGradient>' +
      '</defs>';
    s += '<rect width="240" height="260" rx="28" fill="url(#' + id + '-bg)"/>';
    if (sc >= max) s += '<circle cx="120" cy="112" r="118" fill="url(#' + id + '-halo)"/>';
    if (sc <= 2) {
      // どよーん線
      s += '<g stroke="#9f99ad" stroke-width="2.2" stroke-linecap="round" opacity=".55">' +
        '<path d="M30 26 V66"/><path d="M42 18 V56"/><path d="M54 28 V60"/>' +
        '<path d="M186 28 V60"/><path d="M198 18 V56"/><path d="M210 26 V66"/></g>';
    }
    const n = Math.min(SPARKLE_POS.length, Math.floor(sc * SPARKLE_POS.length / max));
    for (let i = 0; i < n; i++) {
      const p = SPARKLE_POS[i];
      s += star(p[0], p[1], p[2], i % 2 ? '#fff' : '#ffe3ef', 0.95);
    }
    return s;
  }

  /* ---------- 髪 ---------- */
  function hairBack(st, c) {
    switch (st) {
      case 0:
        return '<path d="M120 34 C64 34 50 78 56 122 C60 152 52 178 42 204 L58 196 L60 212 L72 196 L84 204 L86 170 L154 170 L156 204 L168 196 L180 212 L182 196 L198 204 C188 178 180 152 184 122 C190 78 176 34 120 34Z" fill="' + c.base + '"/>';
      case 1:
        return '<path d="M164 76 C202 84 208 150 192 200 C186 172 182 132 166 104Z" fill="' + c.base + '"/>' +
          '<path d="M120 38 C70 38 60 76 62 112 C64 138 66 152 72 164 L168 164 C174 152 176 138 178 112 C180 76 170 38 120 38Z" fill="' + c.base + '"/>';
      case 2:
        return '<path d="M120 34 C62 34 50 80 54 126 C56 152 44 172 48 196 C52 220 40 232 50 250 L190 250 C200 232 188 220 192 196 C196 172 184 152 186 126 C190 80 178 34 120 34Z" fill="' + c.base + '"/>';
      default:
        return '<path d="M120 32 C60 32 48 80 52 126 C54 152 42 172 46 196 C50 214 36 226 44 242 C50 254 64 254 72 248 L168 248 C176 254 190 254 196 242 C204 226 190 214 194 196 C198 172 186 152 188 126 C192 80 180 32 120 32Z" fill="' + c.base + '"/>';
    }
  }

  // 顔の横に垂れる毛束（顔より手前に描く）
  function hairSide(st, c) {
    let lock;
    switch (st) {
      case 0:
        lock = '<path d="M66 100 C60 130 66 150 60 172 L72 152 C74 132 72 114 75 102Z" fill="' + c.base + '"/>';
        break;
      case 1:
        lock = '<path d="M67 104 C64 120 66 134 70 146 C72 134 72 118 74 106Z" fill="' + c.base + '"/>';
        break;
      case 2:
        lock = '<path d="M68 100 C58 140 72 166 62 196 C54 218 64 236 58 252 C72 250 84 236 84 218 C84 196 92 170 86 140 C84 124 82 112 80 104Z" fill="' + c.base + '"/>';
        break;
      default:
        lock = '<path d="M70 102 C58 136 74 158 64 182 C56 200 70 210 64 226 C58 240 70 252 84 248 C74 240 84 228 80 214 C76 200 92 188 88 164 C86 140 88 120 84 106Z" fill="' + c.base + '"/>' +
          '<path d="M66 226 C60 236 66 246 78 246 M70 186 C64 194 66 204 72 208" stroke="' + c.shade + '" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    }
    return lock + mirror(lock);
  }

  function hairBangs(st, c) {
    let s;
    switch (st) {
      case 0:
        s = '<path d="M64 108 C58 58 90 40 120 40 C150 40 182 58 176 108 L168 98 L162 110 L152 96 L145 108 L136 94 L128 106 L120 92 L112 106 L104 94 L95 108 L88 96 L78 110 L72 98Z" fill="' + c.base + '"/>' +
          // アホ毛
          '<path d="M114 42 Q104 20 90 24 M128 40 Q142 18 156 28 M66 76 Q50 66 46 78 M174 80 Q192 72 194 86" stroke="' + c.base + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
        break;
      case 1:
        s = '<path d="M64 112 C58 60 90 42 120 42 C152 42 182 60 176 112 C172 94 166 82 156 74 C140 92 108 100 78 98 C72 102 67 106 64 112Z" fill="' + c.base + '"/>';
        break;
      case 2:
        s = '<path d="M64 114 C58 60 90 40 120 40 C150 40 182 60 176 114 C170 98 164 88 158 82 C156 92 152 100 146 104 C144 94 140 86 134 80 C130 92 126 98 120 102 C118 92 114 84 108 80 C102 92 96 100 88 104 C88 94 86 88 82 84 C76 92 70 102 64 114Z" fill="' + c.base + '"/>';
        break;
      default:
        s = '<path d="M62 116 C54 60 88 38 120 38 C152 38 186 60 178 116 C172 92 158 70 126 58 L120 66 L114 58 C82 70 68 92 62 116Z" fill="' + c.base + '"/>' +
          '<path d="M114 60 C100 72 92 88 92 104 C100 88 108 76 118 66Z" fill="' + c.base + '"/>' +
          '<path d="M126 60 C140 72 148 88 148 104 C140 88 132 76 122 66Z" fill="' + c.base + '"/>';
    }
    if (st >= 1) {
      // 天使の輪
      const w = st >= 2 ? 6 : 4;
      s += '<path d="M84 60 Q120 44 156 60" stroke="#fff" stroke-opacity="' + (st >= 2 ? 0.38 : 0.22) + '" stroke-width="' + w + '" fill="none" stroke-linecap="round"/>';
    }
    return s;
  }

  /* ---------- 顔 ---------- */
  const FACE = 'M70 104 C70 62 92 52 120 52 C148 52 170 62 170 104 C170 136 156 156 140 166 C132 171 126 173 120 173 C114 173 108 171 100 166 C84 156 70 136 70 104Z';

  function neck(skin, shade) {
    return '<path d="M107 150 L107 200 L133 200 L133 150Z" fill="' + skin + '"/>' +
      '<path d="M107 160 Q120 178 133 160 L133 172 Q120 184 107 172Z" fill="' + shade + '"/>';
  }

  function ears(skin, shade) {
    const e = '<ellipse cx="71" cy="120" rx="7" ry="11" fill="' + skin + '"/>' +
      '<path d="M73 113 Q68 120 73 127" stroke="' + shade + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
    return e + mirror(e);
  }

  // 目はローカル座標 (0,0) 中心・外側が +x で描き、左目は反転して使う
  function eyeLocal(st, id) {
    if (st === 0) {
      return '<ellipse cx="0" cy="0" rx="3.4" ry="4" fill="#2a2220"/>' +
        '<path d="M-5 8 Q0 10 5 8" stroke="#c9a291" stroke-width="1.1" fill="none"/>';
    }
    if (st === 1) {
      return '<path d="M-8 -4 Q0 -10 8 -4" stroke="#2a2220" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="0" cy="1" rx="5" ry="6" fill="#3b2a22"/>' +
        '<circle cx="1.8" cy="-1.4" r="1.7" fill="#fff"/>';
    }
    const big = st === 3;
    const w = big ? 12 : 11;
    let s = '<path d="M' + (-w) + ' -3 Q0 -15 ' + w + ' -3 Q' + (w - 1) + ' 10 0 11 Q' + (1 - w) + ' 10 ' + (-w) + ' -3Z" fill="#fff"/>' +
      '<g clip-path="url(#' + id + '-eyeclip' + st + ')">' +
      '<ellipse cx="-1" cy="1" rx="' + (big ? 8 : 7.5) + '" ry="' + (big ? 10 : 9.5) + '" fill="url(#' + id + '-iris' + st + ')"/>' +
      '<ellipse cx="-1" cy="2" rx="3.6" ry="4.6" fill="#1a0f0d"/>' +
      (big ? '<path d="M-6 7 Q-1 10 4 7" stroke="#ffb3c6" stroke-width="1.6" fill="none" opacity=".9"/>' : '') +
      '</g>' +
      '<circle cx="3" cy="-3" r="' + (big ? 3 : 2.6) + '" fill="#fff"/>' +
      '<circle cx="-4" cy="5" r="1.3" fill="#fff" opacity=".85"/>' +
      '<path d="M-9 -11 Q0 -18 10 -10" stroke="#c99a8a" stroke-width="1" fill="none" opacity=".7"/>' +
      '<path d="M' + (-w - 1) + ' -3 Q0 -16 ' + (w + 1) + ' -4" stroke="#2a2220" stroke-width="' + (big ? 3.8 : 3.2) + '" fill="none" stroke-linecap="round"/>';
    if (big) {
      s += '<path d="M12 -4 L18 -9 M8 -9 L11 -13 M3 -11 L5 -15" stroke="#2a2220" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        '<path d="M-8 9 Q0 13 8 9" stroke="#8a5a4a" stroke-width=".9" fill="none" opacity=".6"/>' +
        star(-5, -5, 2.6, '#fff', 0.95);
    }
    return s;
  }

  function eyeDefs(id) {
    function clip(st) {
      const w = st === 3 ? 12 : 11;
      return '<clipPath id="' + id + '-eyeclip' + st + '"><path d="M' + (-w) + ' -3 Q0 -15 ' + w + ' -3 Q' + (w - 1) + ' 10 0 11 Q' + (1 - w) + ' 10 ' + (-w) + ' -3Z"/></clipPath>';
    }
    return '<defs>' + clip(2) + clip(3) +
      '<linearGradient id="' + id + '-iris2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#24160f"/><stop offset="1" stop-color="#7a4a36"/></linearGradient>' +
      '<linearGradient id="' + id + '-iris3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1a26"/><stop offset=".6" stop-color="#9a5466"/><stop offset="1" stop-color="#d98a96"/></linearGradient>' +
      '</defs>';
  }

  function eyes(st, id) {
    return '<g transform="translate(143 118)">' + eyeLocal(st, id) + '</g>' +
      '<g transform="translate(97 118) scale(-1 1)">' + eyeLocal(st, id) + '</g>';
  }

  function glasses(st) {
    if (st === 0) {
      // 瓶底メガネ
      const lens = function (cx) {
        return '<circle cx="' + cx + '" cy="118" r="16" fill="#f3f6fb" fill-opacity=".9"/>' +
          '<circle cx="' + cx + '" cy="118" r="11" stroke="#a9bccf" stroke-width="1.4" fill="none"/>' +
          '<circle cx="' + cx + '" cy="118" r="6" stroke="#a9bccf" stroke-width="1.4" fill="none"/>' +
          '<circle cx="' + cx + '" cy="118" r="16" stroke="#33333f" stroke-width="4.5" fill="none"/>';
      };
      return lens(97) + lens(143) +
        '<path d="M113 116 Q120 111 127 116" stroke="#33333f" stroke-width="4" fill="none"/>' +
        '<path d="M81 114 L70 110 M159 114 L170 110" stroke="#33333f" stroke-width="3.5" stroke-linecap="round"/>';
    }
    if (st === 1) {
      return '<g stroke="#9b6f58" stroke-width="2" fill="#fff" fill-opacity=".12">' +
        '<rect x="83" y="108" width="28" height="21" rx="9"/><rect x="129" y="108" width="28" height="21" rx="9"/></g>' +
        '<path d="M111 116 Q120 112 129 116 M83 114 L72 112 M157 114 L168 112" stroke="#9b6f58" stroke-width="2" fill="none" stroke-linecap="round"/>';
    }
    return '';
  }

  function brows(makeupSt, hairSt) {
    let b;
    if (makeupSt === 0) {
      b = '<path d="M131 101 L143 99 L155 102" stroke="#2a2220" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    } else {
      b = '<path d="M131 101 Q143 95 156 99" stroke="' + HAIR[hairSt].brow + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    }
    return b + mirror(b);
  }

  function nose(st, shade) {
    let s = '<path d="M121 131 Q119 136 121 138" stroke="' + shade + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
    if (st === 3) s += '<path d="M120 118 L120 128" stroke="#fff" stroke-width="2" opacity=".55" stroke-linecap="round"/>';
    return s;
  }

  function blush(st) {
    if (st === 0) return '';
    const op = [0, 0.3, 0.45, 0.5][st];
    let s = '<ellipse cx="88" cy="137" rx="10" ry="5" fill="#ff8fa3" opacity="' + op + '"/>' +
      '<ellipse cx="152" cy="137" rx="10" ry="5" fill="#ff8fa3" opacity="' + op + '"/>';
    if (st === 3) {
      const h = '<path d="M82 138 l4 -4 M88 139 l4 -4 M94 138 l4 -4" stroke="#ff6f8a" stroke-width="1.2" opacity=".7" stroke-linecap="round"/>';
      s += h + mirror(h);
    }
    return s;
  }

  function mouth(st) {
    switch (st) {
      case 0:
        return '<path d="M113 151 Q120 149 127 151" stroke="#b5776a" stroke-width="2" fill="none" stroke-linecap="round"/>';
      case 1:
        return '<path d="M112 149 Q120 156 128 149" stroke="#b5776a" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
      case 2:
        return '<path d="M112 149 Q120 159 128 149 Q120 152 112 149Z" fill="#f07f95"/>';
      default:
        return '<path d="M111 148 Q116 146 120 148 Q124 146 129 148 Q120 161 111 148Z" fill="#e8566f"/>' +
          '<ellipse cx="123.5" cy="152" rx="2.6" ry="1.2" fill="#fff" opacity=".75"/>';
    }
  }

  /* ---------- 服 ---------- */
  const BODY = 'M30 262 C34 214 62 200 96 194 C104 192 112 191 120 191 C128 191 136 192 144 194 C178 200 206 214 210 262Z';

  function clothes(st, skin) {
    const crewSkin = '<path d="M103 192 Q120 212 137 192Z" fill="' + skin + '"/>';
    switch (st) {
      case 0: {
        const stripe = '<path d="M44 256 C50 224 68 208 94 200" stroke="#fff" stroke-width="4" fill="none" opacity=".75"/>';
        return '<path d="' + BODY + '" fill="#74809a"/>' + stripe + mirror(stripe) +
          '<path d="M98 188 L101 205 Q120 213 139 205 L142 188 Q120 197 98 188Z" fill="#5f6a84"/>' +
          '<path d="M120 208 V262" stroke="#d7dbe4" stroke-width="2.5"/>' +
          '<rect x="117" y="212" width="6" height="10" rx="2" fill="#d7dbe4"/>' +
          '<path d="M70 236 q10 -6 18 2 M150 232 q10 6 18 -2" stroke="#5f6a84" stroke-width="1.6" fill="none"/>';
      }
      case 1:
        return '<path d="' + BODY + '" fill="#fafafa" stroke="#e2e2e2" stroke-width="1.5"/>' + crewSkin +
          '<path d="M103 192 Q120 212 137 192" stroke="#e2e2e2" stroke-width="3" fill="none"/>';
      case 2: {
        const flap = '<path d="M120 205 C128 203 134 198 137 192 C142 194 146 198 146 202 C140 212 128 214 120 205Z" fill="#fff" stroke="#f4b4c8" stroke-width="1.2"/>';
        const sleeve = '<path d="M40 250 C40 222 56 206 78 202" stroke="#f4b4c8" stroke-width="2" fill="none"/>';
        return '<path d="' + BODY + '" fill="#ffd0de"/>' + crewSkin + sleeve + mirror(sleeve) + flap + mirror(flap) +
          '<path d="M120 206 L110 200 L110 212Z M120 206 L130 200 L130 212Z" fill="#ff6f9c"/>' +
          '<circle cx="120" cy="206" r="2.6" fill="#ff4f86"/>';
      }
      default:
        return '<path d="' + BODY + '" fill="#7b55a8"/>' +
          '<path d="M103 192 L120 228 L137 192Z" fill="' + skin + '"/>' +
          '<path d="M103 192 L120 228 L137 192" stroke="#e9dbff" stroke-width="2.5" fill="none" stroke-linejoin="round"/>' +
          '<path d="M58 232 Q78 210 100 206" stroke="#fff" stroke-opacity=".25" stroke-width="6" fill="none" stroke-linecap="round"/>';
    }
  }

  /* ---------- アクセ ---------- */
  function ribbon(x, y, sc, color, center) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(18) scale(' + sc + ')">' +
      '<path d="M0 0 C-6 -10 -20 -12 -18 0 C-20 12 -6 10 0 0Z" fill="' + color + '"/>' +
      '<path d="M0 0 C6 -10 20 -12 18 0 C20 12 6 10 0 0Z" fill="' + color + '"/>' +
      '<path d="M0 0 L-7 15 L-2 16Z M0 0 L7 15 L2 16Z" fill="' + color + '"/>' +
      '<path d="M-14 -4 Q-9 -7 -5 -3 M14 -4 Q9 -7 5 -3" stroke="#fff" stroke-opacity=".5" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
      '<circle r="3.8" fill="' + center + '"/>' +
      '</g>';
  }

  function hairAcc(st) {
    if (st === 1) {
      return '<rect x="136" y="70" width="20" height="4" rx="2" fill="#ffcf4d" transform="rotate(-28 146 72)"/>' +
        '<rect x="140" y="78" width="20" height="4" rx="2" fill="#ff9ec0" transform="rotate(-28 150 80)"/>';
    }
    if (st === 2) return ribbon(158, 54, 1, '#ff6b9a', '#ff4d88');
    if (st === 3) return ribbon(158, 52, 1.2, '#ff4d88', '#fffaf0');
    return '';
  }

  function earrings(st) {
    if (st === 2) {
      return '<circle cx="71" cy="133" r="2.6" fill="#f2c94c"/><circle cx="169" cy="133" r="2.6" fill="#f2c94c"/>';
    }
    if (st === 3) {
      const e = '<path d="M71 131 V137" stroke="#e2c26b" stroke-width="1.2"/>' +
        '<circle cx="71" cy="140.5" r="4.2" fill="#fffaf0" stroke="#e6d3a8" stroke-width="1"/>' +
        '<circle cx="69.8" cy="139.2" r="1.2" fill="#fff"/>';
      return e + mirror(e);
    }
    return '';
  }

  function necklace(st) {
    if (st !== 3) return '';
    return '<path d="M106 196 Q120 218 134 196" stroke="#f2c94c" stroke-width="1.4" fill="none"/>' +
      '<circle cx="120" cy="214" r="3.8" fill="#fffaf0" stroke="#e9cf7a" stroke-width="1"/>';
  }

  /* ---------- 組み立て ---------- */
  function render(parts, opts) {
    opts = opts || {};
    const max = opts.maxScore || 15;
    const id = 'g' + (++uidSeq);
    const p = parts;
    const sc = p.hair + p.eyes + p.makeup + p.fashion + p.acc;
    const hc = HAIR[p.hair];
    const skin = SKIN[p.makeup];
    const shade = SKIN_SHADE[p.makeup];

    return '<svg viewBox="0 0 240 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="女の子のイラスト">' +
      eyeDefs(id) +
      background(sc, max, id) +
      hairBack(p.hair, hc) +
      neck(skin, shade) +
      clothes(p.fashion, skin) +
      necklace(p.acc) +
      ears(skin, shade) +
      '<path d="' + FACE + '" fill="' + skin + '"/>' +
      brows(p.makeup, p.hair) +
      eyes(p.eyes, id) +
      nose(p.makeup, shade) +
      blush(p.makeup) +
      mouth(p.makeup) +
      glasses(p.eyes) +
      hairSide(p.hair, hc) +
      hairBangs(p.hair, hc) +
      hairAcc(p.acc) +
      earrings(p.acc) +
      '</svg>';
  }

  root.Character = { render: render };
})(typeof self !== 'undefined' ? self : this);
