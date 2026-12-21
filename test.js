// Chạy: node test.js
const assert = require('assert');
const R = require('./rules');
const roll = (s, a, b, rnd) => R.apply(s, { type: 'roll', dice: [a, b] }, rnd);
const at = name => R.BOARD.findIndex(t => t.name === name);

// Bàn cờ khớp hình: 40 ô, 4 góc đúng chỗ, 4 bãi biển, 9 nhóm màu mỗi nhóm 3 ô
assert.equal(R.BOARD.length, 40);
assert.deepEqual([0, 10, 20, 30].map(i => R.BOARD[i].kind), ['start', 'jail', 'airport', 'festival']);
assert.deepEqual(R.BOARD.filter(t => t.kind === 'beach').map(t => t.name), ['Biển Đồ Sơn', 'Biển Sầm Sơn', 'Biển Nha Trang', 'Bãi Sao']);
for (let g = 0; g < 9; g++) assert.equal(R.BOARD.filter(t => t.group === g).length, 3);

// Mua đất: Hồ Gươm (ô 1) giá 60
let s = roll(R.newGame(['An', 'Bình']), 0, 1);
assert.equal(s.phase, 'decide'); assert.equal(s.pending.type, 'buy');
s = R.apply(s, { type: 'accept' });
assert.equal(s.owner[1], 0); assert.equal(s.players[0].cash, 1440); assert.equal(s.turn, 1);

// Lệnh sai phase bị bỏ qua
assert.strictEqual(R.apply(s, { type: 'accept' }), s);

// Trả tiền thuê rồi được hỏi mua lại với giá gấp đôi
s = roll(s, 0, 1);
assert.equal(s.players[1].cash, 1500 - 9);           // 60 × 0.15
assert.equal(s.pending.type, 'buyout'); assert.equal(s.pending.cost, 120);
s = R.apply(s, { type: 'accept' });
assert.equal(s.owner[1], 1); assert.equal(s.players[0].cash, 1440 + 9 + 120);

// Qua Xuất phát +200
s = R.newGame(['An', 'Bình']); s.players[0].pos = 38;
s = roll(s, 1, 2);                                     // 38 → 1
assert.equal(s.players[0].pos, 1); assert.equal(s.players[0].cash, 1700); assert.equal(s.players[0].laps, 1);

// Đổ đôi thì đi tiếp, 3 lần đôi vào tù Côn Đảo
s = R.newGame(['An', 'Bình']);
s = roll(s, 1, 1); s = R.apply(s, { type: 'skip' }); assert.equal(s.turn, 0);
s = roll(s, 1, 1); s = R.apply(s, { type: 'skip' }); assert.equal(s.turn, 0);
s = roll(s, 1, 1);
assert.equal(s.players[0].pos, at('Côn Đảo')); assert.equal(s.players[0].jail, 3); assert.equal(s.turn, 1);

// Trong tù: không ra được thì ở lại, nộp 50 xu thì ra
s.turn = 0; s = roll(s, 1, 2); assert.equal(s.players[0].jail, 2); assert.equal(s.players[0].pos, 10);
s.turn = 0; s = R.apply(s, { type: 'payJail' }); assert.equal(s.players[0].jail, 0); assert.equal(s.players[0].cash, 1450);

// Đủ nhóm màu thì tiền thuê ×2, lễ hội ×2 nữa
s = R.newGame(['An', 'Bình']); s.owner[1] = s.owner[2] = 0;
assert.equal(R.rent(s, 1), 9); s.owner[3] = 0;
assert.equal(R.rent(s, 1), 18); s.festival = 1; assert.equal(R.rent(s, 1), 36);

// Bãi biển: tiền thuê theo số bãi đang có
s = R.newGame(['An', 'Bình']); s.owner[9] = s.owner[12] = s.owner[24] = 0;
assert.equal(R.rent(s, 9), 200);

// Thiếu tiền thì bán đất 75%, vẫn thiếu thì phá sản và người còn lại thắng
s = R.newGame(['An', 'Bình']);
const cd = at('Châu Đốc');
s.owner[cd] = 1; s.level[cd] = 4;                      // khách sạn của Bình: thuê 400 × 3.2 = 1280
s.players[0].cash = 100; s.owner[1] = 0;               // An có 100 xu + Hồ Gươm (bán được 45)
s.players[0].pos = cd - 4; s = roll(s, 2, 2);
assert.equal(s.players[0].out, true); assert.equal(s.owner[1], null);
assert.equal(s.players[1].cash, 1500 + 145); assert.equal(s.phase, 'over'); assert.equal(s.winner, 1);

// Thắng khi có cả 4 bãi biển
s = R.newGame(['An', 'Bình', 'Chi']); s.owner[9] = s.owner[12] = s.owner[24] = 0;
s.players[0].pos = 37; s = roll(s, 1, 1); s = R.apply(s, { type: 'accept' });
assert.equal(s.phase, 'over'); assert.equal(s.winner, 0);

// Sân bay: lượt sau bay tới ô tùy chọn
s = R.newGame(['An', 'Bình']); s.players[0].pos = 16; s = roll(s, 1, 3);
assert.equal(s.players[0].fly, true); s.turn = 0;
s = R.apply(s, { type: 'fly', tile: 2 });
assert.equal(s.players[0].pos, 2); assert.equal(s.players[0].cash, 1700); assert.equal(s.pending.type, 'buy');

// Ô cơ hội: thẻ "về Xuất phát" (thẻ số 2)
s = R.newGame(['An', 'Bình']); s = roll(s, 2, 3, () => 2 / 7);
assert.equal(s.players[0].pos, 0); assert.equal(s.players[0].cash, 1700);

// Chơi ngẫu nhiên 300 ván, không được lỗi và tiền không bao giờ âm
for (let g = 0; g < 300; g++) {
  let t = R.newGame(['A', 'B', 'C', 'D']), n = 0;
  while (t.phase !== 'over' && n++ < 3000) {
    const p = t.players[t.turn], d = () => 1 + Math.floor(Math.random() * 6);
    if (t.phase === 'roll') t = p.fly ? R.apply(t, { type: 'fly', tile: (p.pos + 5) % t.board.length }) : roll(t, d(), d());
    else if (t.phase === 'decide') t = R.apply(t, { type: p.cash > t.pending.cost + 200 ? 'accept' : 'skip' });
    else t = R.apply(t, { type: 'pick', tile: t.owner.findIndex((o, j) => o === t.turn && t.board[j].kind === 'land') });
    t.players.forEach(q => assert.ok(q.cash >= 0));
  }
}
console.log('Tất cả test đều qua');
