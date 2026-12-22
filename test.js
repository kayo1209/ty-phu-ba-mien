// Chạy: node test.js
const assert = require('assert');
const R = require('./rules');
const roll = (s, a, b, rnd) => R.apply(s, { type: 'roll', dice: [a, b] }, rnd);
const at = name => R.BOARD.findIndex(t => t.name === name);
const JAIL = at('Đảo hoang'), AIR = at('Sân bay'), FEST = at('Đấu trường'), HN = at('Hà Nội'), HP = at('Hải Phòng');

// Bàn cờ khớp ảnh mẫu: 32 ô, 4 góc, đúng thứ tự trên ảnh, 4 bãi biển, 7 nhóm màu
assert.equal(R.BOARD.length, 32);
assert.deepEqual([0, 8, 16, 24].map(i => R.BOARD[i].kind), ['start', 'jail', 'festival', 'airport']);
assert.deepEqual(R.BOARD.map(t => t.name), ['Bắt đầu', 'Cà Mau', 'Cần Thơ', 'Bến Tre', 'Phú Quốc', 'Vũng Tàu', 'TP. Hồ Chí Minh', 'Cơ hội',
  'Đảo hoang', 'Nha Trang', 'Đà Lạt', 'Buôn Ma Thuột', 'Cơ hội', 'Hội An', 'Huế', 'Đà Nẵng',
  'Đấu trường', 'Hạ Long', 'Sa Pa', 'Ninh Bình', 'Cơ hội', 'Hải Phòng', 'Hà Nội', 'Thuế',
  'Sân bay', 'Vịnh Hạ Long', 'Mũi Né', 'Sầm Sơn', 'Cơ hội', 'Sự kiện', 'Thuế', 'Khu nghỉ dưỡng']);
assert.equal(R.BOARD.filter(t => t.kind === 'beach').length, 4);
assert.deepEqual([...Array(7)].map((_, g) => R.BOARD.filter(t => t.group === g).length), [3, 2, 2, 3, 3, 2, 2]);

// Mua đất: Cà Mau (ô 1) giá 8, đúng số in trên ảnh
let s = roll(R.newGame(['An', 'Bình']), 0, 1);
assert.equal(s.phase, 'decide'); assert.equal(s.pending.type, 'buy');
s = R.apply(s, { type: 'accept' });
assert.equal(s.owner[1], 0); assert.equal(s.players[0].cash, 1492); assert.equal(s.turn, 1);
assert.strictEqual(R.apply(s, { type: 'accept' }), s);     // lệnh sai phase bị bỏ qua

// Trả tiền thuê rồi được hỏi mua lại với giá gấp đôi
s = roll(s, 0, 1);
assert.equal(s.players[1].cash, 1500 - 1);                  // 8 × 0.15 làm tròn
assert.equal(s.pending.type, 'buyout'); assert.equal(s.pending.cost, 16);

// Mua lại xong được xây tiếp luôn
s = R.apply(s, { type: 'accept' });
assert.equal(s.owner[1], 1); assert.equal(s.turn, 1); assert.equal(s.pending.type, 'upgrade');
s = R.apply(s, { type: 'skip' }); assert.equal(s.level[1], 0); assert.equal(s.turn, 0);

// Chọn mức xây: đất trống được xây thẳng tới Biệt thự, không xây thẳng Khách sạn (Hà Nội 520, mỗi bậc 312)
const onHN = (own, lv, cash = 5000) => { const t = R.newGame(['An', 'Bình'], cash); t.players[0].pos = HN - 3; t.players[0].laps = 1; if (own) { t.owner[HN] = 0; t.level[HN] = lv; } return roll(t, 1, 2); };
s = onHN(false, 0); assert.deepEqual(R.builds(s, HN).map(b => b.cost), [520, 832, 1144, 1456]);
assert.strictEqual(R.apply(s, { type: 'accept', level: 4 }), s);
s = R.apply(s, { type: 'accept', level: 3 }); assert.equal(s.level[HN], 3); assert.equal(s.owner[HN], 0); assert.equal(s.players[0].cash, 5000 - 1456);
s = onHN(false, 0, 1000); assert.strictEqual(R.apply(s, { type: 'accept', level: 2 }), s);       // thiếu tiền
// đất của mình: lên thẳng nhiều bậc, không chọn lùi; Khách sạn chỉ xây được từ Biệt thự
s = onHN(true, 1); assert.deepEqual(R.builds(s, HN), [{ level: 2, cost: 312 }, { level: 3, cost: 624 }]);
assert.strictEqual(R.apply(s, { type: 'accept', level: 1 }), s);
s = R.apply(s, { type: 'accept', level: 3 }); assert.equal(s.level[HN], 3); assert.equal(s.players[0].cash, 5000 - 624);
s = onHN(true, 3); assert.deepEqual(R.builds(s, HN), [{ level: 4, cost: 312 }]);
s = R.apply(s, { type: 'accept', level: 4 }); assert.equal(s.level[HN], 4);
// bãi biển chỉ có một mức
s = R.newGame(['An', 'Bình']); assert.deepEqual(R.builds(s, 4), [{ level: 0, cost: 120 }]);

// Qua Bắt đầu +300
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
s = roll(jailed(), 1, 1); assert.equal(s.players[0].jail, 0); assert.equal(s.players[0].pos, JAIL + 2); // ô đất, tránh ô Cơ hội rút thẻ ngẫu nhiên assert.equal(s.doubles, 0);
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

// Đủ nhóm màu thì tiền thuê ×2 (Hà Nội 520 × 0.15 = 78)
s = R.newGame(['An', 'Bình']); s.owner[HN] = 0;
assert.equal(R.rent(s, HN), 78); s.owner[HP] = 0; assert.equal(R.rent(s, HN), 156);

// Lễ hội: trả 50 xu, ×1.8; chọn lại đúng ô đó thì ×2.0, ×2.2; chọn ô khác thì về ×1.8
const toFest = t => { t.players[t.turn].pos = FEST - 4; return roll(t, 1, 3); };
s = R.newGame(['An', 'Bình']); s.owner[HN] = s.owner[HP] = 0;
s = toFest(s); assert.equal(s.phase, 'pick');
assert.strictEqual(R.apply(s, { type: 'pick', tile: 3 }), s);                // không phải đất của mình
s = R.apply(s, { type: 'pick', tile: HN });
assert.equal(s.players[0].cash, 1450); assert.equal(s.festival, HN); assert.equal(R.festX(s), '1.8');
assert.equal(R.rent(s, HN), Math.round(156 * 1.8));
s.turn = 0; s = R.apply(toFest(s), { type: 'pick', tile: HN }); assert.equal(R.festX(s), '2.0'); assert.equal(R.rent(s, HN), 312);
s.turn = 0; s = R.apply(toFest(s), { type: 'pick', tile: HN }); assert.equal(R.festX(s), '2.2'); assert.equal(R.rent(s, HN), Math.round(156 * 2.2));
s.turn = 0; s = R.apply(toFest(s), { type: 'pick', tile: HP }); assert.equal(s.festival, HP); assert.equal(R.festX(s), '1.8'); assert.equal(R.rent(s, HN), 156);
// bỏ qua thì không mất tiền; thiếu 50 xu thì không được hỏi
s.turn = 0; const c0 = s.players[0].cash; s = R.apply(toFest(s), { type: 'pick', tile: null }); assert.equal(s.players[0].cash, c0);
s = R.newGame(['An', 'Bình']); s.owner[HN] = 0; s.players[0].cash = 40; s = toFest(s); assert.equal(s.phase, 'roll'); assert.equal(s.players[0].cash, 40);

// Bãi biển: tiền thuê theo số bãi đang có; lễ hội cũng nhân được
const BEACHES = R.BOARD.map((t, j) => t.kind === 'beach' ? j : -1).filter(j => j >= 0);
assert.deepEqual(BEACHES.map(j => R.BOARD[j].name), ['Phú Quốc', 'Nha Trang', 'Mũi Né', 'Sầm Sơn']);
s = R.newGame(['An', 'Bình']); BEACHES.slice(0, 3).forEach(j => { s.owner[j] = 0; });
assert.equal(R.rent(s, 4), 200); s.festival = 4; s.fest10 = 18; assert.equal(R.rent(s, 4), 360);

// Sân bay: lượt sau trả 25 xu bay tới đất trống; không bay vào đất người khác hay ô góc
s = R.newGame(['An', 'Bình']); s.players[0].pos = AIR - 4; s = roll(s, 1, 3);
assert.equal(s.players[0].fly, true); s.turn = 0; s.owner[3] = 1;
assert.strictEqual(R.apply(s, { type: 'fly', tile: 3 }), s);                 // đất của Bình
assert.strictEqual(R.apply(s, { type: 'fly', tile: 0 }), s);                 // ô Bắt đầu
assert.strictEqual(R.apply(s, { type: 'fly', tile: FEST }), s);              // ô Đấu trường
const poor = structuredClone(s); poor.players[0].cash = 20; assert.strictEqual(R.apply(poor, { type: 'fly', tile: 2 }), poor);
s = R.apply(s, { type: 'fly', tile: 2 });                                    // qua Bắt đầu: +300 −25
assert.equal(s.players[0].pos, 2); assert.equal(s.players[0].cash, 1775); assert.equal(s.pending.type, 'buy'); assert.equal(s.players[0].fly, false);

// Thiếu tiền thì bán đất 75%, vẫn thiếu thì phá sản và người còn lại thắng
s = R.newGame(['An', 'Bình']);
s.owner[HN] = 1; s.level[HN] = 4;                         // khách sạn của Bình: thuê 520 × 3.2 = 1664
s.players[0].cash = 100; s.owner[1] = 0;                  // An có 100 xu + Cà Mau (bán được 6)
s.players[0].pos = HN - 4; s = roll(s, 2, 2);
assert.equal(s.players[0].out, true); assert.equal(s.owner[1], null);
assert.equal(s.players[1].cash, 1500 + 106); assert.equal(s.phase, 'over'); assert.equal(s.winner, 1);

// Thắng khi có cả 4 bãi biển
s = R.newGame(['An', 'Bình', 'Chi']); BEACHES.slice(0, 3).forEach(j => { s.owner[j] = 0; });
s.players[0].pos = BEACHES[3] - 2; s = roll(s, 1, 1); s = R.apply(s, { type: 'accept' });
assert.equal(s.phase, 'over'); assert.equal(s.winner, 0);

// Ô cơ hội (ô 7): thẻ "về Bắt đầu" (thẻ số 2)
s = R.newGame(['An', 'Bình']); s = roll(s, 3, 4, () => 2 / 7);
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
    } else if (t.phase === 'decide') {
      const can = t.pending.type === 'buyout' ? [t.pending] : R.builds(t, t.pending.tile).filter(b => b.cost <= p.cash), pick = can[Math.floor(Math.random() * can.length)];
      t = R.apply(t, pick && p.cash > pick.cost + 200 ? { type: 'accept', level: pick.level } : { type: 'skip' });
    }
    else t = R.apply(t, { type: 'pick', tile: t.board.findIndex((_, j) => R.canFest(t, j)) });
    t.players.forEach(q => assert.ok(q.cash >= 0));
    if (t.festival !== null) assert.notEqual(t.owner[t.festival], null);
  }
}
console.log('Tất cả test đều qua');
