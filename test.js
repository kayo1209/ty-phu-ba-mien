// Chạy: node test.js
const assert = require('assert');
const R = require('./rules');
const roll = (s, a, b, rnd) => R.apply(s, { type: 'roll', dice: [a, b] }, rnd);
const at = name => R.BOARD.findIndex(t => t.name === name);
const JAIL = at('Côn Đảo'), AIR = at('Sân bay'), FEST = at('Lễ hội');

// Bàn cờ khớp hình: 32 ô, 4 góc, đúng thứ tự trên hình, 4 bãi biển, 8 nhóm màu
assert.equal(R.BOARD.length, 32);
assert.deepEqual([0, 8, 16, 24].map(i => R.BOARD[i].kind), ['start', 'jail', 'airport', 'festival']);
assert.deepEqual(R.BOARD.map(t => t.name), ['Xuất phát', 'Hồ Gươm', 'Hạ Long', 'Sa Pa', 'Cơ hội', 'Hà Giang', 'Ninh Bình', 'Biển Đồ Sơn',
  'Côn Đảo', 'Pù Luông', 'Biển Sầm Sơn', 'Phong Nha', 'Sự kiện', 'Huế', 'Hội An', 'Đà Nẵng',
  'Sân bay', 'Lý Sơn', 'Quy Nhơn', 'Biển Nha Trang', 'Đà Lạt', 'Buôn Ma Thuột', 'Mũi Né', 'Cơ hội',
  'Lễ hội', 'TP. Hồ Chí Minh', 'Củ Chi', 'Tây Ninh', 'Cần Thơ', 'Sự kiện', 'Thuế', 'Bãi Sao']);
assert.equal(R.BOARD.filter(t => t.kind === 'beach').length, 4);
assert.deepEqual([...Array(8)].map((_, g) => R.BOARD.filter(t => t.group === g).length), [2, 3, 2, 3, 2, 3, 2, 2]);

// Mua đất: Hồ Gươm (ô 1) giá 60
let s = roll(R.newGame(['An', 'Bình']), 0, 1);
assert.equal(s.phase, 'decide'); assert.equal(s.pending.type, 'buy');
s = R.apply(s, { type: 'accept' });
assert.equal(s.owner[1], 0); assert.equal(s.players[0].cash, 1440); assert.equal(s.turn, 1);
assert.strictEqual(R.apply(s, { type: 'accept' }), s);     // lệnh sai phase bị bỏ qua

// Trả tiền thuê rồi được hỏi mua lại với giá gấp đôi
s = roll(s, 0, 1);
assert.equal(s.players[1].cash, 1500 - 9);                  // 60 × 0.15
assert.equal(s.pending.type, 'buyout'); assert.equal(s.pending.cost, 120);

// Qua Xuất phát +300
s = R.newGame(['An', 'Bình']); s.players[0].pos = 30;
s = roll(s, 1, 2);                                          // 30 → 1
assert.equal(s.players[0].pos, 1); assert.equal(s.players[0].cash, 1800); assert.equal(s.players[0].laps, 1);

// 3 lần đổ đôi liền thì vào Côn Đảo
s = R.newGame(['An', 'Bình']);
s = roll(s, 1, 1); s = R.apply(s, { type: 'skip' });
s = roll(s, 1, 1); s = R.apply(s, { type: 'skip' });
s = roll(s, 1, 1);
assert.equal(s.players[0].pos, JAIL); assert.equal(s.players[0].jail, 3); assert.equal(s.turn, 1);

// Trong tù, cách 1: không ra đôi thì ở lại
const jailed = (card = false) => { const t = R.newGame(['An', 'Bình']); t.players[0].pos = JAIL; t.players[0].jail = 3; t.players[0].jailCard = card; return t; };
s = roll(jailed(), 1, 2); assert.equal(s.players[0].jail, 2); assert.equal(s.players[0].pos, JAIL); assert.equal(s.turn, 1);
// cách 1: ra đôi thì ra tù và đi luôn, không được đổ thêm
s = roll(jailed(), 1, 1); assert.equal(s.players[0].jail, 0); assert.equal(s.players[0].pos, JAIL + 2); // ô bãi biển, tránh ô Sự kiện rút thẻ ngẫu nhiên assert.equal(s.doubles, 0);
// cách 2: nộp 200 xu rồi được đổ như thường
s = R.apply(jailed(), { type: 'payJail' });
assert.equal(s.players[0].jail, 0); assert.equal(s.players[0].cash, 1300); assert.equal(s.turn, 0); assert.equal(s.phase, 'roll');
s = roll(s, 1, 2); assert.equal(s.players[0].pos, JAIL + 3);
s = jailed(); s.players[0].cash = 150; assert.strictEqual(R.apply(s, { type: 'payJail' }), s);   // thiếu tiền thì không nộp được
// cách 3: dùng thẻ ra tù rồi được đổ như thường
s = R.apply(jailed(true), { type: 'useCard' });
assert.equal(s.players[0].jail, 0); assert.equal(s.players[0].jailCard, false); assert.equal(s.players[0].cash, 1500); assert.equal(s.turn, 0);
s = jailed(); assert.strictEqual(R.apply(s, { type: 'useCard' }), s);                            // không có thẻ
// vào tù khi đang có thẻ: thẻ không tự dùng, vẫn bị giam
s = R.newGame(['An', 'Bình']); s.players[0].jailCard = true; s.players[0].pos = JAIL - 3;
s = roll(s, 1, 2); assert.equal(s.players[0].jail, 3); assert.equal(s.players[0].jailCard, true);
// ngoài tù thì không có lệnh ra tù
s = R.newGame(['An', 'Bình']); assert.strictEqual(R.apply(s, { type: 'payJail' }), s);

// Đủ nhóm màu thì tiền thuê ×2
s = R.newGame(['An', 'Bình']); s.owner[1] = 0;
assert.equal(R.rent(s, 1), 9); s.owner[2] = 0; assert.equal(R.rent(s, 1), 18);

// Lễ hội: trả 50 xu, ×1.8; chọn lại đúng ô đó thì ×2.0, ×2.2; chọn ô khác thì về ×1.8
const toFest = t => { t.players[t.turn].pos = FEST - 4; return roll(t, 1, 3); };
s = R.newGame(['An', 'Bình']); s.owner[1] = s.owner[2] = 0;
s = toFest(s); assert.equal(s.phase, 'pick');
assert.strictEqual(R.apply(s, { type: 'pick', tile: 3 }), s);                // không phải đất của mình
s = R.apply(s, { type: 'pick', tile: 1 });
assert.equal(s.players[0].cash, 1450); assert.equal(s.festival, 1); assert.equal(R.festX(s), '1.8');
assert.equal(R.rent(s, 1), Math.round(18 * 1.8));
s.turn = 0; s = R.apply(toFest(s), { type: 'pick', tile: 1 }); assert.equal(R.festX(s), '2.0'); assert.equal(R.rent(s, 1), 36);
s.turn = 0; s = R.apply(toFest(s), { type: 'pick', tile: 1 }); assert.equal(R.festX(s), '2.2'); assert.equal(R.rent(s, 1), Math.round(18 * 2.2));
s.turn = 0; s = R.apply(toFest(s), { type: 'pick', tile: 2 }); assert.equal(s.festival, 2); assert.equal(R.festX(s), '1.8'); assert.equal(R.rent(s, 1), 18);
// bỏ qua thì không mất tiền; thiếu 50 xu thì không được hỏi
s.turn = 0; const c0 = s.players[0].cash; s = R.apply(toFest(s), { type: 'pick', tile: null }); assert.equal(s.players[0].cash, c0);
s = R.newGame(['An', 'Bình']); s.owner[1] = 0; s.players[0].cash = 40; s = toFest(s); assert.equal(s.phase, 'roll'); assert.equal(s.players[0].cash, 40);

// Bãi biển: tiền thuê theo số bãi đang có; lễ hội cũng nhân được
s = R.newGame(['An', 'Bình']); s.owner[7] = s.owner[10] = s.owner[19] = 0;
assert.equal(R.rent(s, 7), 200); s.festival = 7; s.fest10 = 18; assert.equal(R.rent(s, 7), 360);

// Sân bay: lượt sau trả 25 xu bay tới đất trống; không bay vào đất người khác hay ô góc
s = R.newGame(['An', 'Bình']); s.players[0].pos = AIR - 4; s = roll(s, 1, 3);
assert.equal(s.players[0].fly, true); s.turn = 0; s.owner[3] = 1;
assert.strictEqual(R.apply(s, { type: 'fly', tile: 3 }), s);                 // đất của Bình
assert.strictEqual(R.apply(s, { type: 'fly', tile: 0 }), s);                 // ô Xuất phát
assert.strictEqual(R.apply(s, { type: 'fly', tile: FEST }), s);              // ô Lễ hội
const poor = structuredClone(s); poor.players[0].cash = 20; assert.strictEqual(R.apply(poor, { type: 'fly', tile: 2 }), poor);
s = R.apply(s, { type: 'fly', tile: 2 });                                    // qua Xuất phát: +300 −25
assert.equal(s.players[0].pos, 2); assert.equal(s.players[0].cash, 1775); assert.equal(s.pending.type, 'buy'); assert.equal(s.players[0].fly, false);

// Thiếu tiền thì bán đất 75%, vẫn thiếu thì phá sản và người còn lại thắng
s = R.newGame(['An', 'Bình']);
const ct = at('Cần Thơ');
s.owner[ct] = 1; s.level[ct] = 4;                         // khách sạn của Bình: thuê 400 × 3.2 = 1280
s.players[0].cash = 100; s.owner[1] = 0;                  // An có 100 xu + Hồ Gươm (bán được 45)
s.players[0].pos = ct - 4; s = roll(s, 2, 2);
assert.equal(s.players[0].out, true); assert.equal(s.owner[1], null);
assert.equal(s.players[1].cash, 1500 + 145); assert.equal(s.phase, 'over'); assert.equal(s.winner, 1);

// Thắng khi có cả 4 bãi biển
s = R.newGame(['An', 'Bình', 'Chi']); s.owner[7] = s.owner[10] = s.owner[19] = 0;
s.players[0].pos = 29; s = roll(s, 1, 1); s = R.apply(s, { type: 'accept' });
assert.equal(s.phase, 'over'); assert.equal(s.winner, 0);

// Ô cơ hội: thẻ "về Xuất phát" (thẻ số 2)
s = R.newGame(['An', 'Bình']); s = roll(s, 1, 3, () => 2 / 7);
assert.equal(s.players[0].pos, 0); assert.equal(s.players[0].cash, 1800);

// Chơi ngẫu nhiên 300 ván, không được lỗi và tiền không bao giờ âm
for (let g = 0; g < 300; g++) {
  let t = R.newGame(['A', 'B', 'C', 'D']), n = 0;
  while (t.phase !== 'over' && n++ < 3000) {
    const p = t.players[t.turn], d = () => 1 + Math.floor(Math.random() * 6);
    const flyTo = t.board.findIndex((_, j) => R.canFly(t, p, j));
    if (t.phase === 'roll') {
      if (p.jail && p.jailCard) t = R.apply(t, { type: 'useCard' });
      else if (p.jail && p.cash > 600) t = R.apply(t, { type: 'payJail' });
      else t = flyTo >= 0 && Math.random() < 0.7 ? R.apply(t, { type: 'fly', tile: flyTo }) : roll(t, d(), d());
    } else if (t.phase === 'decide') t = R.apply(t, { type: p.cash > t.pending.cost + 200 ? 'accept' : 'skip' });
    else t = R.apply(t, { type: 'pick', tile: t.board.findIndex((_, j) => R.canFest(t, j)) });
    t.players.forEach(q => assert.ok(q.cash >= 0));
    if (t.festival !== null) assert.notEqual(t.owner[t.festival], null);
  }
}
console.log('Tất cả test đều qua');
