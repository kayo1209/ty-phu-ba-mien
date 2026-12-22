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
assert.equal(s.owner[1], 0); assert.equal(s.players[0].cash, 1992); assert.equal(s.turn, 1);
assert.strictEqual(R.apply(s, { type: 'accept' }), s);     // lệnh sai phase bị bỏ qua

// Trả tiền thuê rồi được hỏi mua lại với giá gấp đôi
s = roll(s, 0, 1);
assert.equal(s.players[1].cash, 2000 - 1);                  // 8 × 0.15 làm tròn
assert.equal(s.pending.type, 'buyout'); assert.equal(s.pending.cost, 16); // gấp đôi vốn đã bỏ vào ô

// Mua lại xong được xây tiếp luôn
s = R.apply(s, { type: 'accept' });
assert.equal(s.owner[1], 1); assert.equal(s.turn, 1); assert.equal(s.pending.type, 'upgrade');
s = R.apply(s, { type: 'skip' }); assert.equal(s.level[1], 0); assert.equal(s.turn, 0);

// Chọn mức xây (Hà Nội 520, mỗi cấp 312): vòng đầu tối đa 2 nhà, đã qua Bắt đầu thì tối đa 3 nhà, khách sạn phải quay lại ô có 3 nhà
const onHN = (own, lv, cash = 5000, laps = 1) => { const t = R.newGame(['An', 'Bình'], cash); t.players[0].pos = HN - 3; t.players[0].laps = laps; if (own) { t.owner[HN] = 0; t.level[HN] = lv; } return roll(t, 1, 2); };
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
s = onHN(false, 0, 5000, 0); assert.deepEqual(R.builds(s, HN).map(b => b.level), [0, 1, 2]);
assert.strictEqual(R.apply(s, { type: 'accept', level: 3 }), s);
s = onHN(true, 2, 5000, 0); assert.equal(s.phase, 'roll');                    // vòng đầu, đã 2 nhà: hết mức xây
// mua lại ô có 3 nhà: chưa được xây khách sạn ngay; khách sạn thì không mua lại được
const onB = lv => { const t = R.newGame(['An', 'Bình'], 9000); t.owner[HN] = 1; t.level[HN] = lv; t.players[0].pos = HN - 3; t.players[0].laps = 1; return roll(t, 1, 2); };
s = onB(3); assert.equal(s.pending.cost, 2 * 1456); s = R.apply(s, { type: 'accept' }); assert.equal(s.owner[HN], 0); assert.equal(s.phase, 'roll'); assert.equal(s.turn, 1);
s = R.apply(onB(1), { type: 'accept' }); assert.deepEqual(R.builds(s, HN).map(b => b.level), [2, 3]);
assert.equal(onB(4).phase, 'roll');
// bãi biển chỉ có một mức
s = R.newGame(['An', 'Bình']); assert.deepEqual(R.builds(s, 4), [{ level: 0, cost: 120 }]);

// Qua Bắt đầu +300
s = R.newGame(['An', 'Bình']); s.players[0].pos = 30;
s = roll(s, 1, 2);                                          // 30 → 1
assert.equal(s.players[0].pos, 1); assert.equal(s.players[0].cash, 2300); assert.equal(s.players[0].laps, 1);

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
assert.equal(s.players[0].jail, 0); assert.equal(s.players[0].cash, 1800); assert.equal(s.turn, 0); assert.equal(s.phase, 'roll');
s = roll(s, 1, 2); assert.equal(s.players[0].pos, JAIL + 3);
s = jailed(); s.players[0].cash = 150; assert.strictEqual(R.apply(s, { type: 'payJail' }), s);   // thiếu tiền thì không nộp được
// cách 3: dùng thẻ ra tù rồi được đổ như thường
s = R.apply(jailed(true), { type: 'useCard' });
assert.equal(s.players[0].jail, 0); assert.equal(s.players[0].jailCard, false); assert.equal(s.players[0].cash, 2000); assert.equal(s.turn, 0);
s = jailed(); assert.strictEqual(R.apply(s, { type: 'useCard' }), s);                            // không có thẻ
// vào tù khi đang có thẻ: thẻ không tự dùng, vẫn bị giam
s = R.newGame(['An', 'Bình']); s.players[0].jailCard = true; s.players[0].pos = JAIL - 3;
s = roll(s, 1, 2); assert.equal(s.players[0].jail, 3); assert.equal(s.players[0].jailCard, true);
// ngoài tù thì không có lệnh ra tù
s = R.newGame(['An', 'Bình']); assert.strictEqual(R.apply(s, { type: 'payJail' }), s);

// Đủ nhóm màu thì tiền thuê ×2 (Hà Nội 520 × 0.15 = 78)
s = R.newGame(['An', 'Bình']); s.owner[HN] = 0;
assert.equal(R.rent(s, HN), 78); s.owner[HP] = 0; assert.equal(R.rent(s, HN), 156);

// Tiền thuê theo cấp: 1 : 2 : 4 : 8,3 : 13,3
s = R.newGame(['An', 'Bình']); s.owner[HN] = 0;
assert.deepEqual([0, 1, 2, 3, 4].map(l => { s.level[HN] = l; return R.rent(s, HN); }), [78, 156, 312, 650, 1040]);

// Giải đấu: trả 50 xu, lần 1 ×2, lần 2 ×3, lần 3 ×4 dù đổi ô hay đổi người; chỉ thành phố của mình
const toFest = t => { t.players[t.turn].pos = FEST - 4; return roll(t, 1, 3); };
s = R.newGame(['An', 'Bình']); s.owner[HN] = s.owner[HP] = 0; s.owner[4] = 0; s.owner[1] = 1;
s = toFest(s); assert.equal(s.phase, 'pick');
for (const bad of [3, 4, 1]) assert.strictEqual(R.apply(s, { type: 'pick', tile: bad }), s);   // chưa có chủ, bãi biển, của Bình
s = R.apply(s, { type: 'pick', tile: HN });
assert.equal(s.players[0].cash, 1950); assert.equal(s.host, HN); assert.equal(R.hostX(s), 2); assert.equal(R.rent(s, HN), 156 * 2);
s = R.apply(toFest(s), { type: 'pick', tile: 1 }); assert.equal(s.host, 1); assert.equal(R.hostX(s), 3); assert.equal(R.rent(s, HN), 156); assert.equal(R.rent(s, 1), 3);
s = R.apply(toFest(s), { type: 'pick', tile: HN }); assert.equal(R.rent(s, HN), 156 * 4);
// lễ hội đầu trận ×2, nhân chung với giải đấu
s.fests = [HN]; assert.equal(R.rent(s, HN), 156 * 8);
// quyền đăng cai đi theo ô khi bị mua lại
s.turn = 1; s.players[1].cash = 9000; s.players[1].pos = HN - 3; s = R.apply(roll(s, 1, 2), { type: 'accept' }); assert.equal(s.owner[HN], 1); assert.equal(s.host, HN);
// bỏ qua thì không mất tiền; thiếu 50 xu thì không được hỏi
s = R.newGame(['An', 'Bình']); s.owner[HN] = 0; s = R.apply(toFest(s), { type: 'pick', tile: null }); assert.equal(s.players[0].cash, 2000); assert.equal(s.host, null);
s = R.newGame(['An', 'Bình']); s.owner[HN] = 0; s.players[0].cash = 40; s = toFest(s); assert.equal(s.phase, 'roll'); assert.equal(s.players[0].cash, 40);

// Đầu trận: 3 thành phố lễ hội khác nhau, người đi đầu ngẫu nhiên, vốn giải đấu tăng theo thứ tự lượt
for (let n = 0; n < 50; n++) { const t = R.newGame(['A', 'B', 'C'], 2000, { rnd: Math.random }); assert.equal(new Set(t.fests).size, 3); t.fests.forEach(i => assert.equal(R.BOARD[i].kind, 'land')); }
s = R.newGame(['A', 'B', 'C', 'D'], 2000, { step: 100, rnd: () => .5 }); assert.equal(s.turn, 2); assert.deepEqual(s.players.map(p => p.cash), [2200, 2300, 2000, 2100]);

// Bãi biển: tiền thuê 25, 50, 100 theo số bãi đang có; không bị mua lại
const BEACHES = R.BOARD.map((t, j) => t.kind === 'beach' ? j : -1).filter(j => j >= 0);
assert.deepEqual(BEACHES.map(j => R.BOARD[j].name), ['Phú Quốc', 'Nha Trang', 'Mũi Né', 'Sầm Sơn']);
s = R.newGame(['An', 'Bình']); assert.deepEqual(BEACHES.slice(0, 3).map(j => { s.owner[j] = 1; return R.rent(s, 4); }), [25, 50, 100]);
s = roll(s, 1, 3); assert.equal(s.players[0].cash, 1900); assert.equal(s.phase, 'roll');

// Sân bay: lượt sau trả 50 xu tới đất chưa có chủ hoặc của mình; không tới đất người khác hay ô góc
s = R.newGame(['An', 'Bình']); s.players[0].pos = AIR - 4; s = roll(s, 1, 3);
assert.equal(s.players[0].fly, true); s.turn = 0; s.owner[3] = 1;
assert.strictEqual(R.apply(s, { type: 'fly', tile: 3 }), s);                 // đất của Bình
assert.strictEqual(R.apply(s, { type: 'fly', tile: 0 }), s);                 // ô Bắt đầu
assert.strictEqual(R.apply(s, { type: 'fly', tile: FEST }), s);              // ô Đấu trường
const poor = structuredClone(s); poor.players[0].cash = 40; assert.strictEqual(R.apply(poor, { type: 'fly', tile: 2 }), poor);
s = R.apply(s, { type: 'fly', tile: 2 });                                    // qua Bắt đầu: +300 −50
assert.equal(s.players[0].pos, 2); assert.equal(s.players[0].cash, 2250); assert.equal(s.pending.type, 'buy'); assert.equal(s.players[0].fly, false);

s = R.newGame(['An', 'Bình']); s.players[0].fly = true; s.players[0].laps = 1; s.owner[HN] = 0; s.level[HN] = 3;
s = R.apply(s, { type: 'fly', tile: HN }); assert.deepEqual(R.builds(s, HN).map(b => b.level), [4]);     // về đất mình xây khách sạn

// Thuế: 10% giá trị tài sản đang có, không tính tiền mặt
const TAX = at('Thuế'); s = R.newGame(['An', 'Bình']); s.owner[HN] = 0; s.level[HN] = 1; s.players[0].pos = TAX - 3; s = roll(s, 1, 2);
assert.equal(s.players[0].cash, 2000 - 83);

// Thiếu tiền thì bán đất 75%, vẫn thiếu thì phá sản và người còn lại thắng
s = R.newGame(['An', 'Bình']);
s.owner[HN] = 1; s.level[HN] = 4;                         // khách sạn của Bình: thuê 520 × 2 = 1040
s.players[0].cash = 100; s.owner[1] = 0;                  // An có 100 xu + Cà Mau (bán được 6)
s.players[0].pos = HN - 4; s = roll(s, 2, 2);
assert.equal(s.players[0].out, true); assert.equal(s.owner[1], null);
assert.equal(s.players[1].cash, 2000 + 106); assert.equal(s.phase, 'over'); assert.equal(s.winner, 1);

// Thắng khi có cả 4 bãi biển
s = R.newGame(['An', 'Bình', 'Chi']); BEACHES.slice(0, 3).forEach(j => { s.owner[j] = 0; });
s.players[0].pos = BEACHES[3] - 2; s = roll(s, 1, 1); s = R.apply(s, { type: 'accept' });
assert.equal(s.phase, 'over'); assert.equal(s.winner, 0);

// Thắng khi trọn một cạnh (kể cả bãi biển) hoặc 3 nhóm màu
const own = list => { const t = R.newGame(['An', 'Bình', 'Chi']); list.forEach(j => { t.owner[j] = 0; }); t.players[0].pos = 1; t.owner[3] = 0; t.level[3] = 4; return roll(t, 1, 1); };
assert.equal(own([25, 31]).phase, 'roll'); assert.match(own([25, 26, 27, 31]).why, /cạnh/); assert.match(own([1, 2, 5, 6, 10, 11]).why, /3 nhóm/);

// Hết giờ: ai nhiều vốn nhất thắng. Rời trận: còn một người thì người đó thắng
s = R.newGame(['An', 'Bình', 'Chi']); s.owner[HN] = 1; s = R.apply(s, { type: 'timeup' }); assert.equal(s.phase, 'over'); assert.equal(s.winner, 1);
s = R.newGame(['An', 'Bình', 'Chi']); s.owner[HN] = 0; s = R.apply(s, { type: 'quit' }); assert.equal(s.turn, 1); assert.equal(s.owner[HN], null); assert.equal(s.phase, 'roll');
s = R.apply(s, { type: 'quit' }); assert.equal(s.winner, 2);

// Thẻ cơ hội (ô 7)
const draw = (key, prep = () => {}) => { const t = R.newGame(['An', 'Bình', 'Chi']); prep(t); const n = R.CARDS.findIndex(c => c.text.startsWith(key)); assert.ok(n >= 0, key); return roll(t, 3, 4, () => (n + .5) / R.CARDS.length); };
assert.equal(R.CARDS.length, 13);
assert.equal(draw('Tiền thưởng').players[0].cash, 2150); assert.equal(draw('Tiền phạt').players[0].cash, 1900);
assert.deepEqual(draw('Sinh nhật').players.map(p => p.cash), [2100, 1950, 1950]);
s = draw('Về ô'); assert.equal(s.players[0].pos, 0); assert.equal(s.players[0].cash, 2300);
assert.equal(draw('Ra Đảo').players[0].jail, 3); assert.equal(draw('Thẻ thoát').players[0].jailCard, true);
s = draw('Ra Sân bay'); assert.equal(s.players[0].pos, AIR); assert.equal(s.players[0].fly, true); assert.equal(s.turn, 1);
s = draw('Tới ô Thuế', t => { t.owner[HN] = 0; }); assert.equal(s.players[0].pos, TAX); assert.equal(s.players[0].cash, 2000 - 52);
// giảm / tăng tiền thuê: giữ lại, tự dùng một lần
for (const [key, paid] of [['Giảm', 39], ['Tăng', 156]]) {
  s = draw(key); s.owner[HN] = 1; s.turn = 0; s.players[0].pos = HN - 3; s = roll(s, 1, 2);
  assert.equal(s.players[0].cash, 2000 - paid); assert.ok(!s.players[0].half && !s.players[0].twice);
}
// động đất, ép bán: chọn ô của đối thủ, trừ khách sạn và ô được bảo vệ
const opp = t => { t.owner[HN] = 1; t.level[HN] = 2; t.owner[HP] = 1; t.level[HP] = 4; t.owner[3] = 1; t.level[3] = 1; t.shield[3] = true; };
s = draw('Động đất', opp); assert.deepEqual(R.BOARD.map((_, i) => i).filter(i => R.canPick(s, i)), [HN]);
assert.strictEqual(R.apply(s, { type: 'pick', tile: HP }), s); s = R.apply(s, { type: 'pick', tile: HN }); assert.equal(s.level[HN], 1); assert.equal(s.turn, 1);
s = R.apply(draw('Ép bán', opp), { type: 'pick', tile: HN }); assert.equal(s.owner[HN], null); assert.equal(s.players[1].cash, 2000 + 858);
s = R.apply(draw('Bảo vệ', t => { t.owner[HN] = 0; }), { type: 'pick', tile: HN }); assert.equal(s.shield[HN], true);
assert.equal(draw('Động đất').turn, 1);                                      // không có ô phù hợp thì hết lượt

// Chơi ngẫu nhiên 300 ván, không được lỗi và tiền không bao giờ âm
for (let g = 0; g < 300; g++) {
  let t = R.newGame(['A', 'B', 'C', 'D'], 2000, { rnd: Math.random }), n = 0;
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
    else { const c = t.board.map((_, j) => j).filter(j => R.canPick(t, j)); assert.ok(c.length); t = R.apply(t, { type: 'pick', tile: c[Math.floor(Math.random() * c.length)] }); }
    t.players.forEach(q => assert.ok(q.cash >= 0));
    if (t.host !== null) assert.notEqual(t.owner[t.host], null);
    t.owner.forEach((o, i) => { if (o === null) assert.ok(!t.level[i] && !t.shield[i]); });
  }
}
console.log('Tất cả test đều qua');
